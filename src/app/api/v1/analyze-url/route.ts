import { NextResponse, type NextRequest } from 'next/server';
import { analyzeWithGemini } from '@/lib/gemini';
import { enforceRateLimit, enforceSameOrigin } from '@/lib/rate-limit';
import {
  buildHeuristicFallbackAnalysis,
  cacheRowToAnalysisResult,
  evaluateLayer1Url,
  inspectBrandImpersonation,
  isLikelyScamMessageText,
  lookupUrlCache,
  normalizeUrl,
  resolveAndExtractSafeUrl,
  upsertUrlCache,
} from '@/lib/shield';
import { analysisAlertFields, findCompanionApprovedUrlAlert } from '@/lib/family-alerts';
import { familyErrorResponse, isUuid, requireFamily, type FamilySession } from '@/lib/family-session';
import type {
  AIAnalysisResult,
  AnalysisSource,
  AnalyzeUrlRequest,
  AnalyzeUrlResponse,
} from '@/types';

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

  if (!isUuid(body.request_id)) {
    return NextResponse.json({ error: 'Yêu cầu kiểm tra chưa có mã hợp lệ.' }, { status: 400 });
  }
  let family: FamilySession;
  try {
    family = await requireFamily(request, 'ELDER');
  } catch (error) {
    return familyErrorResponse(error);
  }
  const contextText =
    typeof body.context_text === 'string' && body.context_text.trim().length > 0
      ? body.context_text.trim().slice(0, 1500)
      : '';
  let analysis: AIAnalysisResult | null = null;
  let source: AnalysisSource = 'GEMINI_AI';
  let modelUsed: string | undefined;
  let effectiveFinalUrl = normalizedUrl;
  let redirectHops = 0;

  // Lớp 1 (<10ms): Chặn trực tiếp .apk/.exe -> Whitelist -> Brand Impersonation rõ ràng
  const layer1 = evaluateLayer1Url(parsedUrl, normalizedUrl);
  if (layer1) {
    analysis = layer1.result;
    source = layer1.source;
  } else {
    // Lớp 1C: Kiểm tra bộ nhớ đệm Supabase `url_cache` (TTL 7 ngày)
    const cachedRow = contextText ? null : await lookupUrlCache(normalizedUrl, 'URL');
    if (cachedRow) {
      analysis = cacheRowToAnalysisResult(cachedRow);
      source = 'CACHE';
    } else {
      // Lớp 2: Giải mã link rút gọn (tối đa 4 bước, chống Redirect-SSRF) & trích xuất HTML an toàn
      const resolved = await resolveAndExtractSafeUrl(normalizedUrl, 3000);
      redirectHops = Math.max(0, resolved.redirectChain.length - 1);

      if (resolved.isInstallerResponse) {
        analysis = {
          risk_score: 98,
          risk_level: 'HIGH',
          category: 'MALWARE_APK_DOWNLOAD',
          is_apk_or_malware: true,
          action: 'BLOCK_AND_NOTIFY_COMPANION',
          friendly_explanation_elder: 'Trang này trả về tệp cài đặt Android từ nguồn lạ. Chạm An Tâm đã chặn để bảo vệ điện thoại của bác.',
          companion_alert_title: 'Đã chặn tệp cài đặt Android từ nguồn lạ',
          companion_empathy_tip: 'Hãy trấn an bác và cùng bác tìm ứng dụng từ kho chính thức.',
        };
        source = 'RULE_LAYER_1';
      } else if (resolved.blockedPrivateRedirect) {
        analysis = {
          risk_score: 90,
          risk_level: 'HIGH',
          category: 'TYPOSQUATTING_OR_SHORTLINK',
          is_apk_or_malware: false,
          action: 'BLOCK_AND_NOTIFY_COMPANION',
          friendly_explanation_elder:
            'Đường link rút gọn này chuyển hướng đến một địa chỉ bất thường và không an toàn. Chạm An Tâm đã chặn ngay để bảo vệ máy của bác.',
          companion_alert_title:
            'Đã chặn đường link rút gọn chuyển hướng bất thường',
          companion_empathy_tip:
            'Bác vừa kiểm tra một đường link rút gọn có chuyển hướng ẩn bất thường. Bạn hãy gọi hỏi thăm nhẹ nhàng xem ai vừa gửi đường link này cho bác nhé.',
        };
        source = 'RULE_LAYER_1';
      } else {
        // Nếu link rút gọn (vd bit.ly) dẫn đến URL đích khác, kiểm tra lại Lớp 1 và Cache trên URL đích thật!
        if (resolved.finalUrl && resolved.finalUrl !== normalizedUrl) {
          try {
            const finalNorm = normalizeUrl(resolved.finalUrl);
            effectiveFinalUrl = finalNorm.normalizedUrl;

            const finalLayer1 = evaluateLayer1Url(
              finalNorm.parsedUrl,
              finalNorm.normalizedUrl
            );
            if (finalLayer1) {
              analysis = finalLayer1.result;
              source = finalLayer1.source;
            } else if (!contextText) {
              const finalCached = await lookupUrlCache(
                finalNorm.normalizedUrl,
                'URL'
              );
              if (finalCached) {
                analysis = cacheRowToAnalysisResult(finalCached);
                source = 'CACHE';
              }
            }
          } catch {
            effectiveFinalUrl = resolved.finalUrl;
          }
        }

        // Lớp 3: Phân tích bằng Gemini AI kèm tín hiệu Redirect Chain, Brand Impersonation & ngữ cảnh tin nhắn đi kèm
        if (!analysis) {
          let effectiveParsed = parsedUrl;
          try {
            effectiveParsed = new URL(effectiveFinalUrl);
          } catch {
            // Giữ parsedUrl gốc
          }

          const brandHint = inspectBrandImpersonation(
            effectiveParsed,
            effectiveFinalUrl
          ).promptWarning;

          const contextParts: string[] = [];
          if (redirectHops > 0) {
            contextParts.push(
              `Chuỗi chuyển hướng (${redirectHops} bước): ${resolved.redirectChain.join(' -> ')}`
            );
          }
          if (brandHint) {
            contextParts.push(brandHint);
          }
          if (contextText) {
            contextParts.push(`Ngữ cảnh tin nhắn đi kèm đường link (Zalo/SMS):\n${contextText}`);
          }
          if (resolved.extractedText) {
            contextParts.push(resolved.extractedText);
          }
          const combinedExtractedContext =
            contextParts.length > 0 ? contextParts.join('\n\n') : undefined;

          try {
            const geminiOutput = await analyzeWithGemini({
              inputType: 'URL',
              target: effectiveFinalUrl,
              extractedText: combinedExtractedContext,
            });
            analysis = geminiOutput.result;
            source = 'GEMINI_AI';
            modelUsed = geminiOutput.modelUsed;

            if (!contextText || analysis.risk_level === 'HIGH') {
              await upsertUrlCache(normalizedUrl, 'URL', analysis);
              if (effectiveFinalUrl !== normalizedUrl) {
                await upsertUrlCache(effectiveFinalUrl, 'URL', analysis);
              }
            }
          } catch (err) {
            console.error(
              '[CleanTap] Gemini analyze-url error:',
              err instanceof Error ? err.message : String(err)
            );
            const hasUrgentContext = contextText && isLikelyScamMessageText(contextText);
            analysis = buildHeuristicFallbackAnalysis(
              hasUrgentContext ? 'SEARCH' : 'URL',
              effectiveFinalUrl,
              combinedExtractedContext
            );
            source = 'FALLBACK_SAFE';
          }
        }
      }
    }
  }

  const companionApprovedAlertId =
    analysis.risk_level === 'MEDIUM'
      ? await findCompanionApprovedUrlAlert(family, effectiveFinalUrl)
      : null;

  const alert = companionApprovedAlertId
    ? { alert_created: false, alert_id: companionApprovedAlertId }
    : await analysisAlertFields(family, body.request_id, 'URL', effectiveFinalUrl, analysis);

  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

  const responsePayload: AnalyzeUrlResponse = {
    ...analysis,
    normalized_url: effectiveFinalUrl,
    ...(effectiveFinalUrl !== normalizedUrl
      ? { final_url: effectiveFinalUrl, redirect_hops: redirectHops }
      : {}),
    ...(companionApprovedAlertId ? { companion_approved: true } : {}),
    source,
    ...(modelUsed ? { model_used: modelUsed } : {}),
    ...alert,
    latency_ms: latencyMs,
  };

  return NextResponse.json(responsePayload, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
