import { NextResponse, type NextRequest } from 'next/server';
import { analyzeWithGemini } from '@/lib/gemini';
import {
  buildHeuristicFallbackAnalysis,
  cacheRowToAnalysisResult,
  evaluateLayer1Url,
  extractSafeHtmlText,
  insertHighRiskAlert,
  lookupUrlCache,
  normalizeUrl,
  upsertUrlCache,
} from '@/lib/shield';
import { DEFAULT_DEVICE_ID } from '@/lib/supabase';
import type {
  AIAnalysisResult,
  AnalysisSource,
  AnalyzeUrlRequest,
  AnalyzeUrlResponse,
  ProtectionLevel,
} from '@/types';

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  let body: Partial<AnalyzeUrlRequest>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json(
        { error: 'Dữ liệu gửi lên không hợp lệ.' },
        { status: 400 }
      );
    }
    body = parsed as Partial<AnalyzeUrlRequest>;
  } catch {
    return NextResponse.json(
      { error: 'Không thể đọc dữ liệu JSON từ yêu cầu.' },
      { status: 400 }
    );
  }

  if (typeof body.url !== 'string' || !body.url.trim()) {
    return NextResponse.json(
      { error: 'Vui lòng cung cấp đường link (url) cần kiểm tra.' },
      { status: 400 }
    );
  }

  let normalizedUrl: string;
  let parsedUrl: URL;
  try {
    const normalized = normalizeUrl(body.url);
    normalizedUrl = normalized.normalizedUrl;
    parsedUrl = normalized.parsedUrl;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Đường link không đúng định dạng.',
      },
      { status: 400 }
    );
  }

  const deviceId =
    typeof body.device_id === 'string' && body.device_id.trim().length > 0
      ? body.device_id.trim()
      : DEFAULT_DEVICE_ID;
  const protectionLevel: ProtectionLevel =
    body.protection_level === 'BASIC' ? 'BASIC' : 'STRICT';

  let analysis: AIAnalysisResult;
  let source: AnalysisSource;
  let modelUsed: string | undefined;

  // Lớp 1 (<10ms): Chặn trực tiếp .apk/.exe -> Kiểm tra Whitelist
  const layer1 = evaluateLayer1Url(parsedUrl, normalizedUrl);
  if (layer1) {
    analysis = layer1.result;
    source = layer1.source;
  } else {
    // Lớp 1C: Kiểm tra bộ nhớ đệm Supabase `url_cache`
    const cachedRow = await lookupUrlCache(normalizedUrl, 'URL');
    if (cachedRow) {
      analysis = cacheRowToAnalysisResult(cachedRow);
      source = 'CACHE';
    } else {
      // Lớp 2 & 3: Trích xuất nội dung HTML (timeout <= 3s) -> Phân tích bằng Gemini AI
      const extractedText = await extractSafeHtmlText(normalizedUrl, 3000);

      try {
        const geminiOutput = await analyzeWithGemini({
          inputType: 'URL',
          target: normalizedUrl,
          extractedText,
          protectionLevel,
        });
        analysis = geminiOutput.result;
        source = 'GEMINI_AI';
        modelUsed = geminiOutput.modelUsed;

        // Lưu cache để các lượt kiểm tra sau phản hồi tức thì
        await upsertUrlCache(normalizedUrl, 'URL', analysis);
      } catch (err) {
        console.error(
          '[CleanTap] Gemini analyze-url error:',
          err instanceof Error ? err.message : String(err)
        );
        analysis = buildHeuristicFallbackAnalysis(
          'URL',
          normalizedUrl,
          extractedText
        );
        source = 'FALLBACK_SAFE';
      }
    }
  }

  // QUAN TRỌNG CHO DEMO & BẢO VỆ THỜI GIAN THỰC:
  // Bất cứ khi nào risk_level === 'HIGH' (từ Lớp 1 .apk, url_cache, hay Gemini),
  // LUÔN tạo bản ghi `HIGH_RISK_BLOCKED` mới trong bảng `alerts` để đẩy Realtime sang Companion Dashboard.
  let alertCreated = false;
  let alertId: string | undefined;

  if (analysis.risk_level === 'HIGH') {
    const alertResult = await insertHighRiskAlert({
      deviceId,
      targetValue: normalizedUrl,
      analysis,
    });
    alertCreated = alertResult.alertCreated;
    alertId = alertResult.alertId;
  }

  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

  const responsePayload: AnalyzeUrlResponse = {
    ...analysis,
    normalized_url: normalizedUrl,
    source,
    ...(modelUsed ? { model_used: modelUsed } : {}),
    alert_created: alertCreated,
    ...(alertId ? { alert_id: alertId } : {}),
    latency_ms: latencyMs,
  };

  return NextResponse.json(responsePayload, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
