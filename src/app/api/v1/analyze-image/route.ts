import { NextResponse, type NextRequest } from 'next/server';
import { analyzeImageWithGemini } from '@/lib/gemini';
import { enforceRateLimit, enforceSameOrigin } from '@/lib/rate-limit';
import {
  buildHeuristicFallbackAnalysis,
  buildImageFallbackAnalysis,
  cacheRowToAnalysisResult,
  evaluateLayer1Url,
  inspectBrandImpersonation,
  lookupUrlCache,
  normalizeUrl,
  resolveAndExtractSafeUrl,
} from '@/lib/shield';
import { analysisAlertFields } from '@/lib/family-alerts';
import { familyErrorResponse, isUuid, requireFamily, type FamilySession } from '@/lib/family-session';
import type {
  AIAnalysisResult,
  AnalysisSource,
  AnalyzeImageRequest,
  AnalyzeImageResponse,
  ImageMimeType,
} from '@/types';

const ALLOWED_IMAGE_MIME = new Set<ImageMimeType>(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB

function extractUrlCandidate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const httpMatch = /https?:\/\/[^\s<>"]+[^\s<>".,;!?)]/i.exec(trimmed);
  if (httpMatch?.[0]) return httpMatch[0];
  if (!/\s/.test(trimmed) && /\.[a-z]{2,}/i.test(trimmed)) return trimmed;
  return null;
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  const blockedCrossSite = enforceSameOrigin(request);
  if (blockedCrossSite) return blockedCrossSite;

  const rateLimited = enforceRateLimit(request, 'analyze', 20, 60_000);
  if (rateLimited) return rateLimited;

  let body: Partial<AnalyzeImageRequest>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json({ error: 'Dữ liệu ảnh gửi lên không hợp lệ.' }, { status: 400 });
    }
    body = parsed as Partial<AnalyzeImageRequest>;
  } catch {
    return NextResponse.json({ error: 'Không thể đọc dữ liệu JSON của ảnh.' }, { status: 400 });
  }

  if (!isUuid(body.request_id)) {
    return NextResponse.json({ error: 'Yêu cầu kiểm tra ảnh chưa có mã hợp lệ.' }, { status: 400 });
  }
  if (!body.mime_type || !ALLOWED_IMAGE_MIME.has(body.mime_type)) {
    return NextResponse.json({ error: 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.' }, { status: 400 });
  }
  const rawBase64 = typeof body.image_base64 === 'string'
    ? body.image_base64.trim().replace(/^data:image\/[a-z]+;base64,/i, '')
    : '';
  if (!rawBase64 || !/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
    return NextResponse.json({ error: 'Dữ liệu ảnh không đúng định dạng.' }, { status: 400 });
  }
  const decodedBytes = Buffer.from(rawBase64, 'base64').byteLength;
  if (decodedBytes === 0 || decodedBytes > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: 'Kích thước ảnh cần nhỏ hơn 2MB.' }, { status: 400 });
  }

  let family: FamilySession;
  try {
    family = await requireFamily(request, 'ELDER');
  } catch (error) {
    return familyErrorResponse(error);
  }

  const qrText = typeof body.qr_text === 'string' ? body.qr_text.trim().slice(0, 1200) : '';
  const urlCandidate = qrText ? extractUrlCandidate(qrText) : null;

  let analysis: AIAnalysisResult | null = null;
  let source: AnalysisSource = 'GEMINI_AI';
  let modelUsed: string | undefined;
  let detectedQrUrl: string | undefined;
  let extractedUrlContext: string | undefined;

  if (urlCandidate) {
    try {
      const normalized = normalizeUrl(urlCandidate);
      detectedQrUrl = normalized.normalizedUrl;
      const layer1 = evaluateLayer1Url(normalized.parsedUrl, normalized.normalizedUrl);
      if (layer1) {
        analysis = layer1.result;
        source = layer1.source;
      } else {
        const cached = await lookupUrlCache(normalized.normalizedUrl, 'URL');
        if (cached) {
          analysis = cacheRowToAnalysisResult(cached);
          source = 'CACHE';
        } else {
          const resolved = await resolveAndExtractSafeUrl(normalized.normalizedUrl, 2500);
          if (resolved.isInstallerResponse || resolved.blockedPrivateRedirect) {
            analysis = buildHeuristicFallbackAnalysis('URL', normalized.normalizedUrl);
            analysis.risk_score = 96;
            analysis.risk_level = 'HIGH';
            analysis.action = 'BLOCK_AND_NOTIFY_COMPANION';
            source = 'RULE_LAYER_1';
          } else {
            const finalTarget = resolved.finalUrl || normalized.normalizedUrl;
            detectedQrUrl = finalTarget;
            let finalParsed = normalized.parsedUrl;
            try {
              finalParsed = new URL(finalTarget);
            } catch {
              // Keep initial parsed URL if final URL cannot be parsed
            }
            const finalLayer1 = evaluateLayer1Url(finalParsed, finalTarget);
            if (finalLayer1) {
              analysis = finalLayer1.result;
              source = finalLayer1.source;
            } else {
              const hint = inspectBrandImpersonation(finalParsed, finalTarget).promptWarning;
              extractedUrlContext = [hint, resolved.extractedText].filter(Boolean).join('\n\n') || undefined;
            }
          }
        }
      }
    } catch {
      // Ignore malformed QR candidate; multimodal AI handles image content directly
    }
  }

  if (!analysis) {
    try {
      const geminiOutput = await analyzeImageWithGemini({
        imageBase64: rawBase64,
        mimeType: body.mime_type,
        qrText: qrText || undefined,
        extractedUrlContext,
      });
      analysis = geminiOutput.result;
      source = 'GEMINI_AI';
      modelUsed = geminiOutput.modelUsed;
    } catch (err) {
      console.error('[CleanTap] Gemini analyze-image error:', err instanceof Error ? err.message : String(err));
      analysis = buildImageFallbackAnalysis(qrText || undefined);
      source = 'FALLBACK_SAFE';
    }
  }

  const targetSummary = detectedQrUrl
    ? detectedQrUrl
    : 'Ảnh chụp tin nhắn / mã QR nghi vấn';
  const alertType = detectedQrUrl ? 'URL' : 'SEARCH';
  const alert = await analysisAlertFields(family, body.request_id, alertType, targetSummary, analysis);
  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

  let targetLabel = 'Ảnh chụp / Mã QR đã kiểm tra';
  if (detectedQrUrl) {
    try {
      targetLabel = new URL(detectedQrUrl).hostname.replace(/^www\./i, '');
    } catch {
      targetLabel = detectedQrUrl;
    }
  }

  const payload: AnalyzeImageResponse = {
    analysis,
    ...(detectedQrUrl ? { detected_qr_url: detectedQrUrl } : {}),
    target_label: targetLabel,
    source,
    ...(modelUsed ? { model_used: modelUsed } : {}),
    ...alert,
    latency_ms: latencyMs,
  };

  return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
}
