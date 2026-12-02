import { NextResponse, type NextRequest } from 'next/server';

interface RateLimitBucket {
  timestamps: number[];
}

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

const globalForRateLimit = globalThis as typeof globalThis & {
  __cleantapRateLimitMap?: Map<string, RateLimitBucket>;
  __cleantapRateLimitLastCleanup?: number;
};

const buckets =
  globalForRateLimit.__cleantapRateLimitMap ??
  (globalForRateLimit.__cleantapRateLimitMap = new Map<string, RateLimitBucket>());

function cleanupExpiredBuckets(now: number, maxWindowMs: number): void {
  const lastCleanup = globalForRateLimit.__cleantapRateLimitLastCleanup ?? 0;
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) {
    return;
  }
  globalForRateLimit.__cleantapRateLimitLastCleanup = now;

  for (const [key, bucket] of buckets.entries()) {
    const active = bucket.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
}

export function extractClientIdentifier(request: NextRequest): string {
  for (const header of ['x-vercel-forwarded-for', 'cf-connecting-ip', 'x-real-ip', 'x-forwarded-for']) {
    const raw = request.headers.get(header);
    const firstIp = raw?.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }
  const host = request.headers.get('host')?.trim();
  const ua = (request.headers.get('user-agent') || '').slice(0, 64);
  return host || ua ? `fallback:${host}:${ua}` : 'local-client';
}

/**
 * Chặn yêu cầu cross-site gửi từ trang web lạ nhằm bảo vệ các API AI/TTS và hạn mức sử dụng.
 */
export function enforceSameOrigin(request: NextRequest): NextResponse | null {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json(
      { error: 'Yêu cầu cần được gửi trực tiếp từ Chạm An Tâm.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return null;
}

/**
 * Bộ giới hạn tần suất Sliding-Window gọn nhẹ lưu trên bộ nhớ tiến trình:
 * Bảo vệ hạn mức credit của ElevenLabs, Gemini và Serper trước các lượt gọi lặp bất thường.
 * Trả về `null` nếu hợp lệ, hoặc `NextResponse` (HTTP 429) nếu vượt ngưỡng.
 */
export function enforceRateLimit(
  request: NextRequest,
  scope: 'analyze' | 'tts' | 'family',
  limit: number,
  windowMs = 60_000
): NextResponse | null {
  const now = Date.now();
  cleanupExpiredBuckets(now, windowMs);

  const clientId = extractClientIdentifier(request);
  const key = `${scope}:${clientId}`;
  const existing = buckets.get(key) ?? { timestamps: [] };

  const validTimestamps = existing.timestamps.filter((ts) => now - ts < windowMs);
  if (validTimestamps.length >= limit) {
    const oldestInWindow = validTimestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((windowMs - (now - oldestInWindow)) / 1000)
    );

    return NextResponse.json(
      {
        error:
          'Hệ thống đang nhận khá nhiều yêu cầu liên tiếp. Bác vui lòng chờ vài giây rồi bấm thử lại nhé.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfterSec),
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  validTimestamps.push(now);
  buckets.set(key, { timestamps: validTimestamps });
  return null;
}
