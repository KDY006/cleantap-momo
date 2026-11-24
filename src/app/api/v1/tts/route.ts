import { NextResponse, type NextRequest } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const EDGE_VOICE = 'vi-VN-HoaiMyNeural';
const EDGE_RATE = '-5%';
const EDGE_MAX_CHUNK_LEN = 140;
const EDGE_MAX_RETRIES = 3;
const FALLBACK_CACHE_TTL_MS = 60_000;
const MAX_TEXT_LENGTH = 1200;
const MAX_CACHE_ENTRIES = 100;
const EDGE_CONNECTION_TIMEOUT_MS = 5500;
const EDGE_SYNTHESIS_TIMEOUT_MS = 11000;
const GOOGLE_TTS_MAX_CHUNK_LEN = 180;
const GOOGLE_TTS_TIMEOUT_MS = 6000;

type TtsProvider = 'msedge-tts' | 'google-translate-fallback';

interface CachedTtsEntry {
  audio: Buffer;
  provider: TtsProvider;
  expiresAt: number | null;
}

const globalForTtsCache = globalThis as typeof globalThis & {
  __cleantapTtsCache?: Map<string, CachedTtsEntry>;
};

const ttsCache =
  globalForTtsCache.__cleantapTtsCache ??
  (globalForTtsCache.__cleantapTtsCache = new Map<string, CachedTtsEntry>());

function getFromCache(key: string): CachedTtsEntry | undefined {
  const hit = ttsCache.get(key);
  if (!hit) {
    return undefined;
  }
  if (hit.expiresAt !== null && Date.now() > hit.expiresAt) {
    ttsCache.delete(key);
    return undefined;
  }
  // Đưa mục vừa dùng về cuối Map để giữ thứ tự LRU
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setInCache(key: string, entry: CachedTtsEntry): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, entry);
}

function normalizeTtsText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_LENGTH);
}

function escapeXmlForSsml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Tổng hợp 1 đoạn văn bản ngắn qua Microsoft Edge Neural TTS (`vi-VN-HoaiMyNeural`, tốc độ `-5%`),
 * có cơ chế thử lại 1 lần nếu WebSocket của Edge bị đóng bất ngờ giữa chừng.
 */
async function synthesizeEdgeChunkWithRetry(chunk: string): Promise<Buffer> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < EDGE_MAX_RETRIES; attempt++) {
    const tts = new MsEdgeTTS({
      connectionTimeoutMs: EDGE_CONNECTION_TIMEOUT_MS,
      synthesisTimeoutMs: EDGE_SYNTHESIS_TIMEOUT_MS,
    });

    try {
      await tts.setMetadata(
        EDGE_VOICE,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
      );

      const safeSsmlText = escapeXmlForSsml(chunk);
      const { audioStream } = tts.toStream(safeSsmlText, {
        pitch: '+0Hz',
        rate: EDGE_RATE,
        volume: '+0%',
      });

      const buffer = await new Promise<Buffer>((resolve, reject) => {
        const chunks: Buffer[] = [];
        let settled = false;

        const finish = (err: Error | null, result?: Buffer) => {
          if (settled) {
            return;
          }
          settled = true;
          clearTimeout(guardTimer);
          if (err) {
            reject(err);
          } else {
            resolve(result ?? Buffer.alloc(0));
          }
        };

        const guardTimer = setTimeout(() => {
          audioStream.destroy();
          finish(new Error('msedge-tts synthesis timed out'));
        }, EDGE_SYNTHESIS_TIMEOUT_MS + 1000);

        audioStream.on('data', (dataChunk: Buffer | Uint8Array) => {
          chunks.push(
            Buffer.isBuffer(dataChunk) ? dataChunk : Buffer.from(dataChunk)
          );
        });

        audioStream.on('end', () => {
          finish(null, Buffer.concat(chunks));
        });

        audioStream.on('error', (err: Error) => {
          finish(err);
        });
      });

      if (buffer.byteLength === 0) {
        throw new Error('msedge-tts returned an empty audio buffer');
      }

      return buffer;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt + 1 < EDGE_MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    } finally {
      try {
        tts.close();
      } catch {
        // Bỏ qua lỗi khi WebSocket đã đóng
      }
    }
  }

  throw lastError ?? new Error('msedge-tts synthesis failed after retries');
}

/**
 * Tổng hợp giọng nữ tiếng Việt tự nhiên (`vi-VN-HoaiMyNeural`, tốc độ `-5%`).
 * Tự động tách câu dài (<= 140 ký tự) và xử lý tuần tự để tránh bị giới hạn kết nối WebSocket đồng thời.
 */
async function synthesizeWithMsEdge(text: string): Promise<Buffer> {
  const parts = splitTextIntoChunks(text, EDGE_MAX_CHUNK_LEN);
  const buffers: Buffer[] = [];
  for (const part of parts) {
    buffers.push(await synthesizeEdgeChunkWithRetry(part));
  }
  const combined = Buffer.concat(buffers);
  if (combined.byteLength === 0) {
    throw new Error('msedge-tts combined buffer is empty');
  }
  return combined;
}

/**
 * Chia văn bản dài thành các đoạn theo ranh giới câu/dấu phẩy/từ
 * giúp Edge TTS ổn định hơn và đáp ứng giới hạn ~200 ký tự của Google Translate TTS.
 */
function splitTextIntoChunks(
  text: string,
  maxLen = GOOGLE_TTS_MAX_CHUNK_LEN
): string[] {
  if (text.length <= maxLen) {
    return [text];
  }

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    // Ưu tiên cắt tại dấu kết câu hoặc dấu phẩy, nếu không thì tại khoảng trắng cuối cùng
    const punctIdx = Math.max(
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? '),
      slice.lastIndexOf('; '),
      slice.lastIndexOf(', ')
    );
    const spaceIdx = slice.lastIndexOf(' ');

    let cutAt: number;
    if (punctIdx >= Math.floor(maxLen * 0.45)) {
      cutAt = punctIdx + 1;
    } else if (spaceIdx >= Math.floor(maxLen * 0.4)) {
      cutAt = spaceIdx;
    } else {
      cutAt = maxLen;
    }

    const part = remaining.slice(0, cutAt).trim();
    if (part) {
      chunks.push(part);
    }
    remaining = remaining.slice(cutAt).trim();
  }

  if (remaining) {
    chunks.push(remaining);
  }

  return chunks;
}

/**
 * Fallback dự phòng qua Google Translate TTS proxy tiếng Việt để đảm bảo không bao giờ mất tiếng.
 */
async function synthesizeWithGoogleTranslateFallback(
  text: string
): Promise<Buffer> {
  const parts = splitTextIntoChunks(text, GOOGLE_TTS_MAX_CHUNK_LEN);
  const buffers: Buffer[] = [];

  for (const part of parts) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${encodeURIComponent(
      part
    )}`;
    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(GOOGLE_TTS_TIMEOUT_MS),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.1',
      },
    });

    if (!response.ok) {
      throw new Error(`Google Translate TTS HTTP ${response.status}`);
    }

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength === 0) {
      throw new Error('Google Translate TTS returned empty audio');
    }

    buffers.push(Buffer.from(arrayBuf));
  }

  const combined = Buffer.concat(buffers);
  if (combined.byteLength === 0) {
    throw new Error('Google Translate TTS combined buffer is empty');
  }

  return combined;
}

function buildAudioResponse(
  audio: Buffer,
  provider: TtsProvider,
  cacheStatus: 'HIT' | 'MISS'
): Response {
  return new Response(new Uint8Array(audio), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(audio.byteLength),
      'Cache-Control': 'public, max-age=3600',
      'X-TTS-Voice': provider === 'msedge-tts' ? EDGE_VOICE : 'google-vi',
      'X-TTS-Provider': provider,
      'X-TTS-Cache': cacheStatus,
    },
  });
}

export async function POST(request: NextRequest) {
  let rawText = '';

  try {
    const parsed: unknown = await request.json();
    if (
      parsed &&
      typeof parsed === 'object' &&
      'text' in parsed &&
      typeof (parsed as { text?: unknown }).text === 'string'
    ) {
      rawText = (parsed as { text: string }).text;
    }
  } catch {
    return NextResponse.json(
      { error: 'Không thể đọc dữ liệu JSON từ yêu cầu TTS.' },
      { status: 400 }
    );
  }

  const text = normalizeTtsText(rawText);
  if (!text) {
    return NextResponse.json(
      { error: 'Vui lòng cung cấp nội dung văn bản (text) để đọc.' },
      { status: 400 }
    );
  }

  // 1. Kiểm tra in-memory cache để phát lại tức thì (Onboarding & 7 kịch bản test)
  const cached = getFromCache(text);
  if (cached) {
    return buildAudioResponse(cached.audio, cached.provider, 'HIT');
  }

  // 2. Ưu tiên Microsoft Edge Neural TTS (`vi-VN-HoaiMyNeural`, rate `-5%`)
  try {
    const audio = await synthesizeWithMsEdge(text);
    setInCache(text, { audio, provider: 'msedge-tts', expiresAt: null });
    return buildAudioResponse(audio, 'msedge-tts', 'MISS');
  } catch (edgeErr) {
    console.warn(
      '[CleanTap TTS] msedge-tts error, falling back to Google Translate TTS:',
      edgeErr instanceof Error ? edgeErr.message : String(edgeErr)
    );
  }

  // 3. Tự động fallback sang Google Translate TTS proxy tiếng Việt (chỉ cache ngắn 60s để sớm khôi phục giọng Neural)
  try {
    const fallbackAudio = await synthesizeWithGoogleTranslateFallback(text);
    setInCache(text, {
      audio: fallbackAudio,
      provider: 'google-translate-fallback',
      expiresAt: Date.now() + FALLBACK_CACHE_TTL_MS,
    });
    return buildAudioResponse(
      fallbackAudio,
      'google-translate-fallback',
      'MISS'
    );
  } catch (fallbackErr) {
    console.error(
      '[CleanTap TTS] Both msedge-tts and Google Translate fallback failed:',
      fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
    );
    return NextResponse.json(
      { error: 'Tạm thời không thể tạo âm thanh đọc tiếng Việt.' },
      { status: 502 }
    );
  }
}
