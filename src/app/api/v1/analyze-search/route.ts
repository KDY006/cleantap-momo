import { NextResponse, type NextRequest } from 'next/server';
import { analyzeWithGemini, normalizeAIAnalysisResult } from '@/lib/gemini';
import { enforceRateLimit, enforceSameOrigin } from '@/lib/rate-limit';
import { searchWithSerper } from '@/lib/serper';
import {
  buildHeuristicFallbackAnalysis,
  detectPhoneOrAccountLookup,
  isLikelyScamMessageText,
} from '@/lib/shield';
import { SUPABASE_TABLES } from '@/lib/supabase';
import { analysisAlertFields } from '@/lib/family-alerts';
import { digest, familyErrorResponse, isUuid, requireFamily, type FamilySession } from '@/lib/family-session';
import type {
  AIAnalysisResult,
  AnalysisSource,
  AnalyzeSearchRequest,
  AnalyzeSearchResponse,
  SearchResultItem,
} from '@/types';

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

  const blockedCrossSite = enforceSameOrigin(request);
  if (blockedCrossSite) {
    return blockedCrossSite;
  }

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
  const phoneOrAccount = detectPhoneOrAccountLookup(trimmedQuery);

  const hasApproval = body.approved_alert_id !== undefined;
  const requestId = isUuid(body.request_id) ? body.request_id : null;
  if ((!hasApproval && !requestId) || (hasApproval && !isUuid(body.approved_alert_id))) {
    return NextResponse.json({ error: 'Yêu cầu kiểm tra chưa có mã hợp lệ.' }, { status: 400 });
  }
  let family: FamilySession;
  try {
    family = await requireFamily(request, 'ELDER');
  } catch (error) {
    return familyErrorResponse(error);
  }

  let approved = false;
  if (hasApproval && isUuid(body.approved_alert_id)) {
    if (!family.connection_id || isScamMessagePaste) {
      return NextResponse.json({ error: 'Nội dung chưa có xác nhận phù hợp để tìm kiếm.' }, { status: 403 });
    }
    try {
      const { data, error } = await family.supabase
        .from(SUPABASE_TABLES.ALERTS)
        .select('id')
        .eq('id', body.approved_alert_id)
        .eq('device_id', family.device_id)
        .eq('connection_id', family.connection_id)
        .eq('target_digest', digest(trimmedQuery))
        .eq('alert_type', 'ELDER_HELP_REQUEST')
        .eq('risk_level', 'MEDIUM')
        .eq('status', 'MARKED_SAFE')
        .maybeSingle();
      if (error) throw error;
      approved = Boolean(data);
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

  const extraContextParts: string[] = [];
  if (isScamMessagePaste) {
    extraContextParts.push(
      'NGỮ CẢNH ĐẶC BIỆT: Người lớn tuổi vừa dán một đoạn tin nhắn văn bản nhận được từ Zalo/SMS để kiểm tra xem có phải tin nhắn lừa đảo (dụ đọc OTP, mạo danh Công an/Ngân hàng, chuyển tiền khẩn cấp, đóng phí nhận thưởng) hay không.'
    );
  }
  if (phoneOrAccount) {
    extraContextParts.push(
      phoneOrAccount.kind === 'PHONE'
        ? `NGỮ CẢNH ĐẶC BIỆT: Đầu vào có chứa số điện thoại (${phoneOrAccount.value}). Hãy phân tích rủi ro cuộc gọi/tin nhắn lừa đảo (vishing), KHÔNG tự suy diễn kết luận vu khống nếu thiếu ngữ cảnh, nếu chỉ có số điện thoại đơn lẻ thì cảnh báo mức MEDIUM khuyên kiểm chứng với người thân.`
        : `NGỮ CẢNH ĐẶC BIỆT: Đầu vào có chứa số tài khoản ngân hàng (${phoneOrAccount.value}). Hãy đánh giá nguy cơ bị dụ chuyển tiền vào tài khoản lạ / tài khoản "tạm giữ" và nhắc bác kiểm chứng với người thân.`
    );
  }
  const extractedContext = extraContextParts.length > 0 ? extraContextParts.join('\n') : undefined;

  try {
    const geminiOutput = await analyzeWithGemini({
      inputType: 'SEARCH',
      target: trimmedQuery,
      extractedText: extractedContext,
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

  const canBrowse = !isScamMessagePaste && !phoneOrAccount;
  let results: SearchResultItem[] = [];
  const searchPerformed = analysis.risk_level === 'LOW' ||
    (analysis.risk_level === 'MEDIUM' && (family.protection_level === 'BASIC' || approved) && canBrowse);
  if (searchPerformed) {
    results = await searchWithSerper(trimmedQuery, 6);
  }
  const alert = requestId && !approved
    ? await analysisAlertFields(family, requestId, 'SEARCH', trimmedQuery, analysis)
    : { alert_created: false };

  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

  const responsePayload: AnalyzeSearchResponse = {
    query: trimmedQuery,
    analysis,
    results,
    source,
    ...(modelUsed ? { model_used: modelUsed } : {}),
    ...alert,
    can_browse: canBrowse,
    search_performed: searchPerformed,
    latency_ms: latencyMs,
  };

  return NextResponse.json(responsePayload, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
