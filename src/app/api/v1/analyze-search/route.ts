import { NextResponse, type NextRequest } from 'next/server';
import { analyzeWithGemini, normalizeAIAnalysisResult } from '@/lib/gemini';
import { enforceRateLimit } from '@/lib/rate-limit';
import { searchWithSerper } from '@/lib/serper';
import {
  buildHeuristicFallbackAnalysis,
  insertHighRiskAlert,
  isLikelyScamMessageText,
} from '@/lib/shield';
import { createServerSupabaseClient, DEFAULT_DEVICE_ID, SUPABASE_TABLES } from '@/lib/supabase';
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
    return analysis.risk_level === 'LOW'
      ? normalizeAIAnalysisResult({
          risk_score: 55,
          category: 'OTHER_SUSPICIOUS',
          friendly_explanation_elder: 'Tin nhắn này cần được kiểm tra thêm. Bác nên nhờ người thân xem giúp trước khi làm theo.',
        })
      : analysis;
  }

  const normalizedCategory = String(analysis.category).toUpperCase();
  if (
    !analysis.is_apk_or_malware &&
    analysis.risk_level === 'HIGH' &&
    ADVISORY_SEARCH_CATEGORIES.has(normalizedCategory)
  ) {
    const clampedScore =
      normalizedCategory === 'MIRACLE_MEDICINE_SCAM' ? 60 : 65;
    return normalizeAIAnalysisResult({ ...analysis, risk_score: clampedScore });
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
  if (trimmedQuery.length > 4096) {
    return NextResponse.json({ error: 'Nội dung kiểm tra dài quá 4.096 ký tự.' }, { status: 400 });
  }
  const isScamMessagePaste = isLikelyScamMessageText(trimmedQuery);

  const deviceId =
    typeof body.device_id === 'string' && body.device_id.trim().length > 0
      ? body.device_id.trim()
      : DEFAULT_DEVICE_ID;
  const protectionLevel: ProtectionLevel =
    body.protection_level === 'BASIC' ? 'BASIC' : 'STRICT';

  let approved = false;
  if (typeof body.approved_alert_id === 'string' && body.approved_alert_id.trim()) {
    try {
      const { data, error } = await createServerSupabaseClient()
        .from(SUPABASE_TABLES.ALERTS)
        .select('id')
        .eq('id', body.approved_alert_id.trim())
        .eq('device_id', deviceId)
        .eq('target_value', trimmedQuery)
        .eq('alert_type', 'ELDER_HELP_REQUEST')
        .eq('risk_level', 'MEDIUM')
        .eq('status', 'MARKED_SAFE')
        .maybeSingle();
      if (error) throw error;
      approved = Boolean(data) && !isScamMessagePaste;
    } catch {
      return NextResponse.json({ error: 'Chưa thể kiểm tra xác nhận của người đồng hành.' }, { status: 503 });
    }
    if (!approved) {
      return NextResponse.json({ error: 'Nội dung chưa có xác nhận an toàn phù hợp.' }, { status: 403 });
    }
  }

  let analysis: AIAnalysisResult;
  let source: AnalysisSource;
  let modelUsed: string | undefined;

  try {
    const geminiOutput = await analyzeWithGemini({
      inputType: 'SEARCH',
      target: trimmedQuery,
      extractedText: isScamMessagePaste
        ? 'NGỮ CẢNH ĐẶC BIỆT: Người lớn tuổi vừa dán một đoạn tin nhắn văn bản nhận được từ Zalo/SMS để kiểm tra xem có phải tin nhắn lừa đảo (dụ đọc OTP, mạo danh Công an/Ngân hàng, chuyển tiền khẩn cấp) hay không.'
        : undefined,
    });
    analysis = applySearchRiskPolicy(geminiOutput.result, isScamMessagePaste);
    source = 'GEMINI_AI';
    modelUsed = geminiOutput.modelUsed;
  } catch (err) {
    console.error('[CleanTap] Gemini analyze-search error:', err instanceof Error ? err.message : String(err));
    analysis = applySearchRiskPolicy(buildHeuristicFallbackAnalysis('SEARCH', trimmedQuery), isScamMessagePaste);
    source = 'FALLBACK_SAFE';
  }

  if (approved && analysis.risk_level === 'HIGH') {
    return NextResponse.json({ error: 'Nội dung vẫn có dấu hiệu rủi ro cao.' }, { status: 409 });
  }

  let results: SearchResultItem[] = [];
  let alertCreated = false;
  let alertId: string | undefined;

  if (analysis.risk_level === 'LOW' ||
      (analysis.risk_level === 'MEDIUM' && (protectionLevel === 'BASIC' || approved) && !isScamMessagePaste)) {
    results = await searchWithSerper(trimmedQuery, 6);
  } else if (analysis.risk_level === 'HIGH') {
    const alertResult = await insertHighRiskAlert({
      deviceId,
      targetValue: PRIVACY_MASKED_HIGH_RISK_SEARCH_TARGET,
      analysis: {
        ...analysis,
        companion_alert_title: 'Đã chặn nội dung văn bản có dấu hiệu lừa đảo',
        companion_empathy_tip: 'Hãy hỏi thăm bác và nhắc bác giữ kín mã OTP, mật khẩu và thông tin tài khoản.',
      },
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
