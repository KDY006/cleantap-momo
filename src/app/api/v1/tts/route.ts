import { NextResponse, type NextRequest } from 'next/server';
import { enforceRateLimit, enforceSameOrigin } from '@/lib/rate-limit';

const DEFAULT_ELEVENLABS_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL'; // Sarah — giọng nữ ấm áp, nhẹ nhàng
const ELEVENLABS_MODEL_ID = 'eleven_flash_v2_5';
const ELEVENLABS_LANGUAGE_CODE = 'vi';
const ELEVENLABS_VOICE_SETTINGS = {
  stability: 0.65,
  similarity_boost: 0.75,
  speed: 0.92,
} as const;

const MAX_TEXT_LENGTH = 1200;
const MAX_CACHE_ENTRIES = 100;
const ELEVENLABS_TIMEOUT_MS = 12000;

const globalForElevenLabsTts = globalThis as typeof globalThis & {
  __cleantapElevenLabsCache?: Map<string, Buffer>;
  __cleantapElevenLabsInFlight?: Map<string, Promise<Buffer>>;
};

const audioCache =
  globalForElevenLabsTts.__cleantapElevenLabsCache ??
  (globalForElevenLabsTts.__cleantapElevenLabsCache = new Map<string, Buffer>());

const inFlightSyntheses =
  globalForElevenLabsTts.__cleantapElevenLabsInFlight ??
  (globalForElevenLabsTts.__cleantapElevenLabsInFlight = new Map<
    string,
    Promise<Buffer>
  >());

function getCachedAudio(cacheKey: string): Buffer | undefined {
  const hit = audioCache.get(cacheKey);
  if (!hit) {
    return undefined;
  }
  // Cập nhật thứ tự LRU
  audioCache.delete(cacheKey);
  audioCache.set(cacheKey, hit);
  return hit;
}

function setCachedAudio(cacheKey: string, audio: Buffer): void {
  if (audioCache.has(cacheKey)) {
    audioCache.delete(cacheKey);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(cacheKey, audio);
}

function normalizeTtsText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_LENGTH);
}

/**
 * Chuẩn hóa các từ viết tắt / tên thương hiệu phổ biến sang âm tiếng Việt tự nhiên
 * để model ElevenLabs Flash v2.5 không đọc ngọng hoặc ghép vần sai khi phát giọng đọc.
 */
function normalizeVietnameseForTTS(raw: string): string {
  return normalizeTtsText(raw)
    .replace(/VNeID/gi, 'Vê En E I Đi')
    .replace(/VnExpress/gi, 'Vê En Ích Pờ Rét')
    .replace(/\bSĐT\s*\/\s*STK\b/gi, 'số điện thoại hoặc số tài khoản')
    .replace(/\bSĐT\b/gi, 'số điện thoại')
    .replace(/\bSTK\b/gi, 'số tài khoản')
    .replace(/\bCCCD\b/gi, 'căn cước công dân')
    .replace(/\bOTP\b/gi, 'Ô Tê Pê')
    .replace(/\bSMS\b/gi, 'tin nhắn')
    .replace(/\bQR\b/gi, 'Quy Rờ')
    .replace(/\.apk\b/gi, ' tệp cài đặt A Pê Ca')
    .replace(/\bAPK\b/g, 'A Pê Ca')
    .replace(/\.exe\b/gi, ' tệp cài đặt')
    .replace(/100%/g, 'một trăm phần trăm');
}

function buildAudioResponse(
  audio: Buffer,
  voiceId: string,
  cacheStatus: 'HIT' | 'MISS'
): Response {
  return new Response(new Uint8Array(audio), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(audio.byteLength),
      'Cache-Control': 'private, max-age=3600',
      'X-TTS-Provider': 'elevenlabs',
      'X-TTS-Model': ELEVENLABS_MODEL_ID,
      'X-TTS-Voice': voiceId,
      'X-TTS-Cache': cacheStatus,
    },
  });
}

async function synthesizeWithElevenLabs(
  text: string,
  voiceId: string,
  apiKey: string
): Promise<Buffer> {
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
    voiceId
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(ELEVENLABS_TIMEOUT_MS),
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: ELEVENLABS_MODEL_ID,
      language_code: ELEVENLABS_LANGUAGE_CODE,
      voice_settings: ELEVENLABS_VOICE_SETTINGS,
    }),
  });

  if (!response.ok) {
    const errSnippet = (await response.text().catch(() => '')).slice(0, 300);
    throw new Error(
      `ElevenLabs HTTP ${response.status}${errSnippet ? `: ${errSnippet}` : ''}`
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.byteLength === 0) {
    throw new Error('ElevenLabs returned an empty audio buffer');
  }

  return buffer;
}

export async function POST(request: NextRequest) {
  const blockedCrossSite = enforceSameOrigin(request);
  if (blockedCrossSite) {
    return blockedCrossSite;
  }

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

  const voiceId =
    process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_ELEVENLABS_VOICE_ID;
  const cacheKey = `${voiceId}:${text}`;

  // 1. Trả ngay từ in-memory cache (không gọi lại ElevenLabs, không tốn credit)
  const cached = getCachedAudio(cacheKey);
  if (cached) {
    return buildAudioResponse(cached, voiceId, 'HIT');
  }

  // Giới hạn tần suất đối với các lượt tổng hợp mới (chưa có trong cache) để bảo vệ credit ElevenLabs
  const rateLimited = enforceRateLimit(request, 'tts', 25, 60_000);
  if (rateLimited) {
    return rateLimited;
  }

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    console.error('[CleanTap TTS] Missing ELEVENLABS_API_KEY environment variable.');
    return NextResponse.json(
      { error: 'Chưa cấu hình ELEVENLABS_API_KEY trên máy chủ.' },
      { status: 500 }
    );
  }

  // 2. Chống gọi trùng đồng thời cho cùng 1 đoạn text (tiết kiệm credit)
  let pendingPromise = inFlightSyntheses.get(cacheKey);
  if (!pendingPromise) {
    const spokenText = normalizeVietnameseForTTS(text);
    pendingPromise = synthesizeWithElevenLabs(spokenText, voiceId, apiKey).finally(
      () => {
        inFlightSyntheses.delete(cacheKey);
      }
    );
    inFlightSyntheses.set(cacheKey, pendingPromise);
  }

  try {
    const audioBuffer = await pendingPromise;
    setCachedAudio(cacheKey, audioBuffer);
    return buildAudioResponse(audioBuffer, voiceId, 'MISS');
  } catch (err) {
    console.error(
      '[CleanTap TTS] ElevenLabs synthesis error:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json(
      { error: 'Tạm thời không thể tạo giọng đọc từ ElevenLabs.' },
      { status: 502 }
    );
  }
}
