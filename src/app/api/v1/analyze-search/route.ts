import { NextResponse, type NextRequest } from 'next/server';
import { analyzeWithGemini, normalizeAIAnalysisResult } from '@/lib/gemini';
import { searchWithSerper } from '@/lib/serper';
import {
  buildHeuristicFallbackAnalysis,
  cacheRowToAnalysisResult,
  insertHighRiskAlert,
  lookupUrlCache,
  upsertUrlCache,
} from '@/lib/shield';
import { DEFAULT_DEVICE_ID } from '@/lib/supabase';
import type {
  AIAnalysisResult,
  AnalysisSource,
  AnalyzeSearchRequest,
  AnalyzeSearchResponse,
  ProtectionLevel,
  SearchResultItem,
} from '@/types';

const PRIVACY_MASKED_HIGH_RISK_SEARCH_TARGET =
  '[Từ khóa tìm kiếm có dấu hiệu rủi ro cao — đã ẩn chi tiết riêng tư]';

const ADVISORY_SEARCH_CATEGORIES = new Set([
  'MIRACLE_MEDICINE_SCAM',
  'HIGH_YIELD_INVESTMENT_SCAM',
  'FAKE_JOB_TASK_SCAM',
  'FAKE_PRIZE_SUBSIDY_SCAM',
  'CHEAP_TRAVEL_DEPOSIT_SCAM',
]);

/**
 * Bảo vệ nguyên tắc Privacy by Design (Mục 4 & 7.3 PRD):
 * Khi người lớn tuổi mới chỉ tìm kiếm các từ khóa tư vấn nhạy cảm (thuốc gia truyền, đầu tư lãi cao, việc làm tại nhà),
 * luôn giữ ở mức MEDIUM (`WARN_AND_OFFER_HELP`) để hiện nút "Nhờ con xem giúp", tuyệt đối không tự báo lén sang máy con.
 */
function applySearchRiskPolicy(analysis: AIAnalysisResult): AIAnalysisResult {
  const normalizedCategory = String(analysis.category).toUpperCase();
  if (
    !analysis.is_apk_or_malware &&
    analysis.risk_level === 'HIGH' &&
    ADVISORY_SEARCH_CATEGORIES.has(normalizedCategory)
  ) {
    const clampedScore =
      normalizedCategory === 'MIRACLE_MEDICINE_SCAM' ? 60 : 65;
    return normalizeAIAnalysisResult({
      ...analysis,
      risk_score: clampedScore,
    });
  }
  return analysis;
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  let body: Partial<AnalyzeSearchRequest>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json(
        { error: 'Dữ liệu gửi lên không hợp lệ.' },
        { status: 400 }
      );
    }
    body = parsed as Partial<AnalyzeSearchRequest>;
  } catch {
    return NextResponse.json(
      { error: 'Không thể đọc dữ liệu JSON từ yêu cầu.' },
      { status: 400 }
    );
  }

  if (typeof body.query !== 'string' || !body.query.trim()) {
    return NextResponse.json(
      { error: 'Vui lòng nhập từ khóa cần tìm kiếm.' },
      { status: 400 }
    );
  }

  const trimmedQuery = body.query.trim();
  const normalizedCacheKey = trimmedQuery.toLowerCase();
  const deviceId =
    typeof body.device_id === 'string' && body.device_id.trim().length > 0
      ? body.device_id.trim()
      : DEFAULT_DEVICE_ID;
  const protectionLevel: ProtectionLevel =
    body.protection_level === 'BASIC' ? 'BASIC' : 'STRICT';

  let analysis: AIAnalysisResult;
  let source: AnalysisSource;
  let modelUsed: string | undefined;

  // Kiểm tra cache theo từ khóa chuẩn hóa chữ thường
  const cachedRow = await lookupUrlCache(normalizedCacheKey, 'SEARCH');
  if (cachedRow) {
    analysis = applySearchRiskPolicy(cacheRowToAnalysisResult(cachedRow));
    source = 'CACHE';
  } else {
    try {
      const geminiOutput = await analyzeWithGemini({
        inputType: 'SEARCH',
        target: trimmedQuery,
        protectionLevel,
      });
      analysis = applySearchRiskPolicy(geminiOutput.result);
      source = 'GEMINI_AI';
      modelUsed = geminiOutput.modelUsed;

      await upsertUrlCache(normalizedCacheKey, 'SEARCH', analysis);
    } catch (err) {
      console.error(
        '[CleanTap] Gemini analyze-search error:',
        err instanceof Error ? err.message : String(err)
      );
      analysis = buildHeuristicFallbackAnalysis('SEARCH', trimmedQuery);
      source = 'FALLBACK_SAFE';
    }
  }

  let results: SearchResultItem[] = [];
  let alertCreated = false;
  let alertId: string | undefined;

  if (analysis.risk_level === 'LOW') {
    // An toàn: gọi Serper.dev trả kết quả sạch, TUYỆT ĐỐI KHÔNG ghi alerts (Privacy by Design)
    results = await searchWithSerper(trimmedQuery, 6);
  } else if (analysis.risk_level === 'MEDIUM') {
    // Rủi ro trung bình: KHÔNG tự báo lén sang người thân (chờ bác tự bấm nút nhờ xem giúp).
    // Chế độ STRICT: ẩn hoàn toàn kết quả; chế độ BASIC: vẫn trả về kết quả kèm thẻ cảnh báo.
    if (protectionLevel === 'BASIC') {
      results = await searchWithSerper(trimmedQuery, 6);
    } else {
      results = [];
    }
  } else {
    // Nguy hiểm cao (HIGH): chặn kết quả và đẩy cảnh báo công khai sang Companion Dashboard
    results = [];
    const alertResult = await insertHighRiskAlert({
      deviceId,
      targetValue: PRIVACY_MASKED_HIGH_RISK_SEARCH_TARGET,
      analysis,
    });
    alertCreated = alertResult.alertCreated;
    alertId = alertResult.alertId;
  }

  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

  const responsePayload: AnalyzeSearchResponse = {
    query: trimmedQuery,
    analysis,
    results,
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
