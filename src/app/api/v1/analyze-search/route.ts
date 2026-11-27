import { NextResponse, type NextRequest } from 'next/server';
import { analyzeWithGemini, normalizeAIAnalysisResult } from '@/lib/gemini';
import { enforceRateLimit } from '@/lib/rate-limit';
import { searchWithSerper } from '@/lib/serper';
import {
  buildHeuristicFallbackAnalysis,
  cacheRowToAnalysisResult,
  insertHighRiskAlert,
  isLikelyScamMessageText,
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
  '[Nội dung tin nhắn / tra cứu có dấu hiệu lừa đảo cao — đã ẩn chi tiết riêng tư]';

const ADVISORY_SEARCH_CATEGORIES = new Set([
  'MIRACLE_MEDICINE_SCAM',
  'HIGH_YIELD_INVESTMENT_SCAM',
  'FAKE_JOB_TASK_SCAM',
  'FAKE_PRIZE_SUBSIDY_SCAM',
  'CHEAP_TRAVEL_DEPOSIT_SCAM',
]);

/**
 * Bảo vệ nguyên tắc Privacy by Design:
 * - Với từ khóa tra cứu tư vấn (thuốc gia truyền, đầu tư lãi cao, việc làm tại nhà), giữ mức MEDIUM (`WARN_AND_OFFER_HELP`) để hiện nút "Nhờ con xem giúp", không tự báo lén.
 * - Riêng trường hợp người lớn tuổi dán nguyên một tin nhắn lừa đảo khẩn cấp (dụ đọc OTP, giả danh Công an triệu tập, chuyển khoản cấp cứu) thì giữ nguyên mức HIGH để bảo vệ tức thì.
 */
function applySearchRiskPolicy(
  analysis: AIAnalysisResult,
  isScamMessagePaste: boolean
): AIAnalysisResult {
  if (isScamMessagePaste) {
    return analysis;
  }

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

  const rateLimited = enforceRateLimit(request, 'analyze', 40, 60_000);
  if (rateLimited) {
    return rateLimited;
  }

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
      { error: 'Vui lòng nhập nội dung hoặc từ khóa cần kiểm tra.' },
      { status: 400 }
    );
  }

  const trimmedQuery = body.query.trim();
  const normalizedCacheKey = trimmedQuery.toLowerCase();
  const isScamMessagePaste = isLikelyScamMessageText(trimmedQuery);

  const deviceId =
    typeof body.device_id === 'string' && body.device_id.trim().length > 0
      ? body.device_id.trim()
      : DEFAULT_DEVICE_ID;
  const protectionLevel: ProtectionLevel =
    body.protection_level === 'BASIC' ? 'BASIC' : 'STRICT';

  let analysis: AIAnalysisResult;
  let source: AnalysisSource;
  let modelUsed: string | undefined;

  const cachedRow = await lookupUrlCache(normalizedCacheKey, 'SEARCH');
  if (cachedRow) {
    analysis = applySearchRiskPolicy(
      cacheRowToAnalysisResult(cachedRow),
      isScamMessagePaste
    );
    source = 'CACHE';
  } else {
    try {
      const geminiOutput = await analyzeWithGemini({
        inputType: 'SEARCH',
        target: trimmedQuery,
        extractedText: isScamMessagePaste
          ? 'NGỮ CẢNH ĐẶC BIỆT: Người lớn tuổi vừa dán một đoạn tin nhắn văn bản nhận được từ Zalo/SMS để kiểm tra xem có phải tin nhắn lừa đảo (dụ đọc OTP, mạo danh Công an/Ngân hàng, chuyển tiền khẩn cấp) hay không.'
          : undefined,
        protectionLevel,
      });
      analysis = applySearchRiskPolicy(
        geminiOutput.result,
        isScamMessagePaste
      );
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
    results = await searchWithSerper(trimmedQuery, 6);
  } else if (analysis.risk_level === 'MEDIUM') {
    if (protectionLevel === 'BASIC' && !isScamMessagePaste) {
      results = await searchWithSerper(trimmedQuery, 6);
    } else {
      results = [];
    }
  } else {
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
