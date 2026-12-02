'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BatteryFull,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  HeartHandshake,
  Landmark,
  Mic,
  MicOff,
  Newspaper,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Signal,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { createDemoAlert, getDemoAnalysis, getDemoImageScenario, getDemoSearchResults } from '@/components/demo/scenarios';
import { familyRequest, FamilyRequestError, messageFor, useVisiblePolling } from '@/components/family-client';
import { VISHING_SCENARIO_CONFIG } from '@/lib/vishing';
import type {
  AIAnalysisResult,
  AlertRow,
  AlertStatus,
  AnalyzeImageRequest,
  AnalyzeImageResponse,
  AnalyzeSearchRequest,
  AnalyzeSearchResponse,
  AnalyzeUrlRequest,
  AnalyzeUrlResponse,
  CompanionHelpRequest,
  CompanionHelpResponse,
  ElderRecentAlert,
  InputType,
  ProtectionLevel,
  SearchResultItem,
  VishingAlertRequest,
  VishingAlertResponse,
  VishingScenarioKey,
} from '@/types';
import { FaceIDAssistant } from './FaceIDAssistant';
import { prepareImageForScan } from './image-scan';
import {
  createVietnameseSpeechRecognition,
  type SpeechRecognitionController,
} from './speech';
import { primeVietnameseTTS, useVietnameseTTS } from './useVietnameseTTS';

export interface ElderPhoneTrigger {
  id: number;
  inputType: InputType | 'IMAGE';
  inputValue: string;
  contextText?: string;
  label?: string;
}

export interface ElderPhoneViewProps {
  deviceId?: string;
  elderName?: string;
  companionName?: string;
  protectionLevel: ProtectionLevel;
  externalTrigger?: ElderPhoneTrigger | null;
  onScanningChange?: (isScanning: boolean) => void;
  /** Khi true (route `/elder`), hiển thị tràn màn hình không có khung điện thoại giả để bọc Android `.apk`. */
  standalone?: boolean;
  demoAlerts?: AlertRow[];
  onDemoAlert?: (alert: AlertRow) => void;
  recentAlerts?: ElderRecentAlert[];
  onRefreshRecentAlerts?: () => void;
  isConnected?: boolean;
  ensureSession?: () => Promise<void>;
  onOpenConnection?: () => void;
  connectionPanel?: ReactNode;
}

type ScreenState =
  | { kind: 'HOME' }
  | {
      kind: 'SCANNING';
      scanId: number;
      inputType: InputType | 'IMAGE';
      target: string;
      scenarioLabel?: string;
    }
  | {
      kind: 'URL_RESULT';
      scanId: number;
      target: string;
      data: AnalyzeUrlResponse;
    }
  | {
      kind: 'SEARCH_RESULT';
      scanId: number;
      target: string;
      data: AnalyzeSearchResponse;
    }
  | {
      kind: 'IMAGE_RESULT';
      scanId: number;
      previewUrl?: string;
      data: AnalyzeImageResponse;
    }
  | { kind: 'VISHING_CHECK' }
  | {
      kind: 'VISHING_RESULT';
      scenario: VishingScenarioKey;
      delivery: 'sending' | 'SENT' | 'UNPAIRED' | 'FAILED';
      requestId: string;
      alertId?: string;
    }
  | {
      kind: 'ERROR';
      inputType: InputType;
      target: string;
      contextText?: string;
      message: string;
      requestId: string;
    };

const DEFAULT_DEVICE_ID = 'demo-elder-device-01';
const approvedLinks = registerPlugin<{ open(options: { url: string }): Promise<void> }>('ApprovedLinks');

const SAFE_ZONE_SHORTCUTS = [
  {
    id: 'vnexpress',
    name: 'VnExpress',
    url: 'https://vnexpress.net',
    Icon: Newspaper,
    iconBgClass: 'bg-[#FCEAEA] text-[#991B1B]',
  },
  {
    id: 'tuoitre',
    name: 'Tuổi Trẻ',
    url: 'https://tuoitre.vn',
    Icon: BookOpen,
    iconBgClass: 'bg-[#E8F0FE] text-[#1E40AF]',
  },
  {
    id: 'momo',
    name: 'Ví MoMo',
    url: 'https://momo.vn',
    Icon: Wallet,
    iconBgClass: 'bg-[#FCE7F3] text-[#9D174D]',
  },
  {
    id: 'dichvucong',
    name: 'Dịch vụ công',
    url: 'https://dichvucong.gov.vn',
    Icon: Landmark,
    iconBgClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
] as const;

const SMART_URL_DOMAIN_REGEX =
  /(?:^|\s)(?:https?:\/\/\S+|www\.\S+|[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:com|vn|net|org|gov|edu|xyz|io|co|info|biz|me|vip|top|online|site|club|store|app|link|click|shop|bank|apk|exe)(?:\/[^\s]*)?)(?=\s|$)/i;

/**
 * Tự động phân loại đầu vào:
 * - Nếu chứa `http`, `www.`, đuôi tên miền (`.com`, `.vn`, `.xyz`...) hoặc tệp `.apk`/`.exe` -> Kiểm tra Link.
 * - Ngược lại -> Tìm kiếm an toàn.
 */
export function detectSmartInput(raw: string): { inputType: InputType; value: string; contextText?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { inputType: 'SEARCH', value: '' };
  }

  const embeddedHttp = trimmed.match(/https?:\/\/[^\s<>"]+[^\s<>".,;!?)]/i);
  if (embeddedHttp?.[0]) {
    const value = embeddedHttp[0];
    return {
      inputType: 'URL',
      value,
      ...(trimmed.length > value.length + 4 ? { contextText: trimmed } : {}),
    };
  }

  if (
    !/\s/.test(trimmed) &&
    (/^https?:\/\//i.test(trimmed) ||
      /^www\./i.test(trimmed) ||
      /\.(apk|exe)(?:$|\?|#)/i.test(trimmed) ||
      SMART_URL_DOMAIN_REGEX.test(trimmed))
  ) {
    return { inputType: 'URL', value: trimmed };
  }

  const embeddedDomain = trimmed.match(SMART_URL_DOMAIN_REGEX);
  if (
    embeddedDomain?.[0] &&
    /\.(?:apk|exe|xyz|top|vip|click|online|site|club|store|app|link|shop|pro|info|cfd|sbs|icu|com|vn|net|gov)/i.test(
      embeddedDomain[0]
    )
  ) {
    const value = embeddedDomain[0].trim();
    return {
      inputType: 'URL',
      value,
      ...(trimmed.length > value.length + 4 ? { contextText: trimmed } : {}),
    };
  }

  return { inputType: 'SEARCH', value: trimmed };
}

function looksLikePhoneOrBankInput(raw: string): boolean {
  const compact = raw.trim().replace(/[\s.-]+/g, '');
  if (/^\+?(?:84|0)(?:3|5|7|8|9)\d{8}$/.test(compact) || /^\d{8,16}$/.test(compact)) {
    return true;
  }
  return /(?:\bstk\b|\bsố\s*tài\s*khoản\b|\bchuyển\s*(?:vào|khoản)\b).{0,24}\d{8,16}/i.test(raw);
}

function sanitizeExternalHref(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractDisplayDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    const cleaned = rawUrl.replace(/^https?:\/\//i, '').split('/')[0];
    return cleaned || rawUrl;
  }
}

function formatCompactTarget(inputType: InputType, target: string): string {
  if (inputType === 'URL') {
    return extractDisplayDomain(target);
  }
  const trimmed = target.trim();
  return trimmed.length > 44 ? `${trimmed.slice(0, 44)}…` : trimmed;
}

function getEffectiveTier(analysis: AIAnalysisResult): 'HIGH' | 'MEDIUM' | 'LOW' {
  if (analysis.risk_level === 'HIGH' || analysis.action === 'BLOCK_AND_NOTIFY_COMPANION') {
    return 'HIGH';
  }
  if (analysis.risk_level === 'MEDIUM' || analysis.action === 'WARN_AND_OFFER_HELP') {
    return 'MEDIUM';
  }
  return 'LOW';
}

function formatCompanionShortName(rawName: string): string {
  const withoutParens = rawName.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return withoutParens || rawName.trim() || 'con';
}

export function ElderPhoneView({
  deviceId = DEFAULT_DEVICE_ID,
  elderName = 'Mẹ',
  companionName = 'Minh (Con trai)',
  protectionLevel,
  externalTrigger = null,
  onScanningChange,
  standalone = false,
  demoAlerts,
  onDemoAlert,
  recentAlerts,
  onRefreshRecentAlerts,
  ensureSession,
  isConnected = true,
  onOpenConnection,
  connectionPanel,
}: ElderPhoneViewProps) {
  const [screen, setScreen] = useState<ScreenState>({ kind: 'HOME' });
  const [assistantInput, setAssistantInput] = useState('');
  const [homeNotice, setHomeNotice] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  const [helpStatus, setHelpStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [helpErrorMessage, setHelpErrorMessage] = useState<string | null>(null);
  const [showBasicResults, setShowBasicResults] = useState(false);

  const [redirectNotice, setRedirectNotice] = useState<{
    scanId: number;
    status: 'opened' | 'ready';
  } | null>(null);
  const [previewOpened, setPreviewOpened] = useState(false);
  const [approvedResults, setApprovedResults] = useState<SearchResultItem[] | null>(null);
  const [reviewResultsStatus, setReviewResultsStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [demoAlertId, setDemoAlertId] = useState<string | null>(null);
  const [alertId, setAlertId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [liveResolution, setCompanionResolution] = useState<AlertStatus | null>(null);

  const {
    isSpeaking,
    isLoading: isTtsLoading,
    activeText,
    autoplayBlocked,
    error: audioError,
    speak: speakText,
    stop: stopAllAudio,
    toggle: toggleSpeakText,
  } = useVietnameseTTS();

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);
  const autoOpenedScanIdRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionController | null>(null);
  const lastTriggerIdRef = useRef<number | null>(null);
  const onScanningChangeRef = useRef(onScanningChange);

  const visibleRecentAlerts: ElderRecentAlert[] = (demoAlerts ?? recentAlerts ?? [])
    .filter((item) => item.alert_type === 'ELDER_HELP_REQUEST' || item.status !== 'PENDING')
    .slice(0, 2);

  const companionResolution = demoAlerts
    ? demoAlerts.find((alert) => alert.id === demoAlertId)?.status ?? null
    : isConnected ? liveResolution : null;
  const modeLabel = protectionLevel === 'STRICT' ? 'Nghiêm ngặt' : 'Cơ bản';
  const shortCompanion = formatCompanionShortName(companionName);

  useEffect(() => {
    onScanningChangeRef.current = onScanningChange;
  }, [onScanningChange]);

  const guideSpeechText = `Chào bác! Cháu là Chạm An Tâm. Mỗi khi nhận đường link hay tin nhắn lạ từ Zalo, SMS, bác chỉ cần bấm Dán và Kiểm tra ngay hoặc chọn Chia sẻ vào Chạm An Tâm để cháu xem trước. Nếu an toàn cháu tự mở trang, nếu nguy hiểm cháu sẽ chặn lại và báo cho ${shortCompanion} hỗ trợ bác.`;

  const isGuideSpeaking =
    Boolean(activeText) &&
    activeText === guideSpeechText.replace(/\s+/g, ' ').trim() &&
    (isSpeaking || isTtsLoading);

  const loadReview = useCallback(async (signal: AbortSignal) => {
    if (!alertId) return;
    try {
      const data = await familyRequest<{ status: AlertStatus }>('alerts/' + alertId, { signal });
      if (signal.aborted) return;
      setCompanionResolution(data.status);
      setStatusError(false);
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof FamilyRequestError && [401, 404].includes(error.status)) {
        setCompanionResolution(null);
        setAlertId(null);
        setHelpStatus('idle');
        setHelpErrorMessage('Cảnh báo không còn trong lần ghép đôi này. Bác có thể kiểm tra lại nội dung.');
        setStatusError(false);
        return;
      }
      setStatusError(true);
    }
  }, [alertId]);
  useVisiblePolling(loadReview, Boolean(alertId && isConnected && !onDemoAlert));

  const revokeImagePreview = useCallback(() => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }, []);

  const goHome = useCallback(() => {
    requestSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    revokeImagePreview();
    setAlertId(null);
    setStatusError(false);
    recognitionRef.current?.stop();
    setIsListening(false);
    stopAllAudio();
    setHelpStatus('idle');
    setHelpErrorMessage(null);
    setShowBasicResults(false);
    setPreviewOpened(false);
    setApprovedResults(null);
    setReviewResultsStatus('idle');
    setDemoAlertId(null);
    setCompanionResolution(null);
    setHomeNotice(null);
    setScreen({ kind: 'HOME' });
    onScanningChangeRef.current?.(false);
  }, [revokeImagePreview, stopAllAudio]);

  const runUrlAnalysis = useCallback(
    async (rawUrl: string, scenarioLabel?: string, retryId?: string, contextText?: string) => {
      const cleaned = rawUrl.trim();
      if (!cleaned) {
        setHomeNotice('Bác hãy dán đường link cần kiểm tra vào ô phía trên nhé.');
        return;
      }

      const seq = ++requestSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setAlertId(null);
      setStatusError(false);

      recognitionRef.current?.stop();
      setIsListening(false);
      stopAllAudio();
      setHomeNotice(null);
      setHelpStatus('idle');
      setHelpErrorMessage(null);
      setShowBasicResults(false);
      setPreviewOpened(false);
      setApprovedResults(null);
      setReviewResultsStatus('idle');
      setDemoAlertId(null);
      setCompanionResolution(null);
      setAssistantInput(contextText || cleaned);
      setScreen({
        kind: 'SCANNING',
        scanId: seq,
        inputType: 'URL',
        target: cleaned,
        scenarioLabel,
      });
      onScanningChangeRef.current?.(true);

      if (onDemoAlert) {
        const trustedShortcut = SAFE_ZONE_SHORTCUTS.some(({ url }) => url === cleaned);
        const analysis = getDemoAnalysis('URL', cleaned, trustedShortcut);
        if (!analysis) {
          setHomeNotice('Bác hãy chọn một kịch bản mẫu hoặc mở bản dành cho Bố/Mẹ để kiểm tra đường link này.');
          setScreen({ kind: 'HOME' });
        } else {
          const alert = analysis.risk_level === 'HIGH'
            ? createDemoAlert(deviceId, cleaned, analysis, 'HIGH_RISK_BLOCKED')
            : null;
          if (alert) {
            setDemoAlertId(alert.id);
            onDemoAlert(alert);
          }
          void speakText(
            analysis.friendly_explanation_elder ||
              'Trang web này an toàn, bác cứ yên tâm mở xem nhé.'
          );
          setScreen({
            kind: 'URL_RESULT',
            scanId: seq,
            target: cleaned,
            data: { ...analysis, normalized_url: cleaned, source: 'DEMO', latency_ms: 0, alert_created: Boolean(alert) },
          });
        }
        onScanningChangeRef.current?.(false);
        return;
      }

      const requestId = retryId ?? crypto.randomUUID();
      try {
        await ensureSession?.();
        if (controller.signal.aborted) return;
        const payload: AnalyzeUrlRequest = {
          url: cleaned,
          request_id: requestId,
          ...(contextText ? { context_text: contextText } : {}),
        };
        const data = await familyRequest<AnalyzeUrlResponse>('analyze-url', {
          method: 'POST', body: JSON.stringify(payload), signal: controller.signal,
        });
        if (seq !== requestSeqRef.current) {
          return;
        }

        const targetDisplay = data.normalized_url || cleaned;
        setAlertId(data.alert_id || null);
        if (data.companion_approved) {
          setCompanionResolution('MARKED_SAFE');
        }
        if (data.alert_created) {
          onRefreshRecentAlerts?.();
        }

        setScreen({
          kind: 'URL_RESULT',
          scanId: seq,
          target: targetDisplay,
          data,
        });
        onScanningChangeRef.current?.(false);

        const spokenText =
          data.friendly_explanation_elder ||
          (getEffectiveTier(data) === 'LOW'
            ? 'Trang web này an toàn, bác cứ yên tâm mở xem nhé.'
            : '');
        if (spokenText) {
          void speakText(spokenText);
        }
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) {
          return;
        }
        console.error('[ElderPhoneView] analyze-url error:', err);
        setScreen({
          kind: 'ERROR',
          inputType: 'URL',
          target: cleaned,
          contextText,
          requestId,
          message: messageFor(err, 'Mạng tạm thời chưa ổn định nên chưa kiểm tra được đường link. Bác bấm thử lại giúp cháu nhé.'),
        });
        onScanningChangeRef.current?.(false);
      }
    },
    [deviceId, ensureSession, onDemoAlert, onRefreshRecentAlerts, speakText, stopAllAudio]
  );

  const runSearchAnalysis = useCallback(
    async (rawQuery: string, scenarioLabel?: string, retryId?: string) => {
      const cleaned = rawQuery.trim();
      if (!cleaned) {
        setHomeNotice('Bác hãy gõ câu hỏi hoặc bấm nút Nói để tìm nhé.');
        return;
      }

      const seq = ++requestSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setAlertId(null);
      setStatusError(false);

      recognitionRef.current?.stop();
      setIsListening(false);
      stopAllAudio();
      setHomeNotice(null);
      setHelpStatus('idle');
      setHelpErrorMessage(null);
      setShowBasicResults(false);
      setPreviewOpened(false);
      setApprovedResults(null);
      setReviewResultsStatus('idle');
      setDemoAlertId(null);
      setCompanionResolution(null);
      setAssistantInput(cleaned);
      setScreen({
        kind: 'SCANNING',
        scanId: seq,
        inputType: 'SEARCH',
        target: cleaned,
        scenarioLabel,
      });
      onScanningChangeRef.current?.(true);

      if (onDemoAlert) {
        const analysis = getDemoAnalysis('SEARCH', cleaned);
        if (!analysis) {
          setHomeNotice('Bác hãy chọn một kịch bản mẫu hoặc mở bản dành cho Bố/Mẹ để tìm từ khóa này.');
          setScreen({ kind: 'HOME' });
        } else {
          setScreen({
            kind: 'SEARCH_RESULT',
            scanId: seq,
            target: cleaned,
            data: { query: cleaned, analysis, results: getDemoSearchResults(cleaned), source: 'DEMO', latency_ms: 0, alert_created: false },
          });
          if (analysis.friendly_explanation_elder) {
            void speakText(analysis.friendly_explanation_elder);
          }
        }
        onScanningChangeRef.current?.(false);
        return;
      }

      const requestId = retryId ?? crypto.randomUUID();
      try {
        await ensureSession?.();
        if (controller.signal.aborted) return;
        const payload: AnalyzeSearchRequest = { query: cleaned, request_id: requestId };
        const data = await familyRequest<AnalyzeSearchResponse>('analyze-search', {
          method: 'POST', body: JSON.stringify(payload), signal: controller.signal,
        });
        if (seq !== requestSeqRef.current) {
          return;
        }

        const effectiveQuery = data.query || cleaned;
        setAlertId(data.alert_id || null);
        if (data.alert_created) {
          onRefreshRecentAlerts?.();
        }

        setScreen({
          kind: 'SEARCH_RESULT',
          scanId: seq,
          target: effectiveQuery,
          data,
        });
        onScanningChangeRef.current?.(false);

        if (data.analysis.friendly_explanation_elder) {
          void speakText(data.analysis.friendly_explanation_elder);
        }
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) {
          return;
        }
        console.error('[ElderPhoneView] analyze-search error:', err);
        setScreen({
          kind: 'ERROR',
          inputType: 'SEARCH',
          target: cleaned,
          requestId,
          message: messageFor(err, 'Mạng tạm thời chưa ổn định nên chưa tìm kiếm được. Bác bấm thử lại giúp cháu nhé.'),
        });
        onScanningChangeRef.current?.(false);
      }
    },
    [ensureSession, onDemoAlert, onRefreshRecentAlerts, speakText, stopAllAudio]
  );

  const runDemoImageSample = useCallback((imageSrc?: string) => {
    const seq = ++requestSeqRef.current;
    revokeImagePreview();
    stopAllAudio();
    setHomeNotice(null);
    setHelpStatus('idle');
    setHelpErrorMessage(null);
    setAlertId(null);
    setDemoAlertId(null);
    setCompanionResolution(null);

    const scenario = getDemoImageScenario(imageSrc);
    const demoAnalysis: AIAnalysisResult = {
      risk_score: scenario.riskScore,
      risk_level: scenario.riskLevel,
      category: scenario.category,
      is_apk_or_malware: Boolean(scenario.isApkOrMalware),
      action:
        scenario.riskLevel === 'HIGH'
          ? 'BLOCK_AND_NOTIFY_COMPANION'
          : scenario.riskLevel === 'MEDIUM'
            ? 'WARN_AND_OFFER_HELP'
            : 'ALLOW',
      friendly_explanation_elder: scenario.elderMessage,
      companion_alert_title: scenario.companionTitle,
      companion_empathy_tip: scenario.companionTip,
    };

    let alertCreated = false;
    if (scenario.riskLevel === 'HIGH') {
      const alert = createDemoAlert(deviceId, scenario.targetLabel, demoAnalysis, 'HIGH_RISK_BLOCKED');
      setDemoAlertId(alert.id);
      onDemoAlert?.(alert);
      alertCreated = true;
    }

    void speakText(demoAnalysis.friendly_explanation_elder);
    setScreen({
      kind: 'IMAGE_RESULT',
      scanId: seq,
      previewUrl: scenario.imageSrc,
      data: {
        analysis: demoAnalysis,
        ...(scenario.riskLevel === 'LOW' && scenario.targetUrl
          ? { detected_qr_url: scenario.targetUrl }
          : {}),
        target_label: scenario.targetLabel,
        source: 'DEMO',
        alert_created: alertCreated,
        alert_delivery: alertCreated ? 'SENT' : undefined,
        latency_ms: 0,
      },
    });
  }, [deviceId, onDemoAlert, revokeImagePreview, speakText, stopAllAudio]);

  const runImageAnalysis = useCallback(
    async (file: File) => {
      if (onDemoAlert) {
        runDemoImageSample();
        return;
      }

      const seq = ++requestSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      revokeImagePreview();
      setAlertId(null);
      setStatusError(false);
      recognitionRef.current?.stop();
      setIsListening(false);
      stopAllAudio();
      setHomeNotice(null);
      setHelpStatus('idle');
      setHelpErrorMessage(null);
      setShowBasicResults(false);
      setPreviewOpened(false);
      setApprovedResults(null);
      setReviewResultsStatus('idle');
      setDemoAlertId(null);
      setCompanionResolution(null);
      setScreen({
        kind: 'SCANNING',
        scanId: seq,
        inputType: 'IMAGE',
        target: file.name || 'Ảnh chụp màn hình',
      });
      onScanningChangeRef.current?.(true);

      const requestId = crypto.randomUUID();
      try {
        const prepared = await prepareImageForScan(file);
        if (controller.signal.aborted || seq !== requestSeqRef.current) {
          URL.revokeObjectURL(prepared.previewUrl);
          return;
        }
        previewObjectUrlRef.current = prepared.previewUrl;

        await ensureSession?.();
        if (controller.signal.aborted) return;

        const payload: AnalyzeImageRequest = {
          image_base64: prepared.imageBase64,
          mime_type: prepared.mimeType,
          qr_text: prepared.qrText,
          request_id: requestId,
        };
        const data = await familyRequest<AnalyzeImageResponse>('analyze-image', {
          method: 'POST',
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        if (seq !== requestSeqRef.current) return;

        setAlertId(data.alert_id || null);
        if (data.alert_created) {
          onRefreshRecentAlerts?.();
        }
        setScreen({
          kind: 'IMAGE_RESULT',
          scanId: seq,
          previewUrl: prepared.previewUrl,
          data,
        });
        onScanningChangeRef.current?.(false);

        if (data.analysis.friendly_explanation_elder) {
          void speakText(data.analysis.friendly_explanation_elder);
        }
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        revokeImagePreview();
        setHomeNotice(
          messageFor(
            err,
            err instanceof Error && err.message ? err.message : 'Chưa thể kiểm tra ảnh lúc này. Bác thử chọn ảnh rõ hơn nhé.'
          )
        );
        setScreen({ kind: 'HOME' });
        onScanningChangeRef.current?.(false);
      }
    },
    [ensureSession, onDemoAlert, onRefreshRecentAlerts, revokeImagePreview, runDemoImageSample, speakText, stopAllAudio]
  );

  const sendVishingAlert = useCallback(
    async (scenario: VishingScenarioKey, requestId: string) => {
      const config = VISHING_SCENARIO_CONFIG[scenario];
      if (onDemoAlert) {
        const demoAnalysis: AIAnalysisResult = {
          risk_score: 96,
          risk_level: 'HIGH',
          category: 'VISHING_CALL_SCAM',
          is_apk_or_malware: false,
          action: 'BLOCK_AND_NOTIFY_COMPANION',
          friendly_explanation_elder: config.elderMessage,
          companion_alert_title: config.alertTitle,
          companion_empathy_tip: config.empathyTip,
        };
        const alert = createDemoAlert(deviceId, config.targetSummary, demoAnalysis, 'HIGH_RISK_BLOCKED');
        setDemoAlertId(alert.id);
        onDemoAlert(alert);
        setScreen((prev) =>
          prev.kind === 'VISHING_RESULT' && prev.requestId === requestId
            ? { ...prev, delivery: 'SENT', alertId: alert.id }
            : prev
        );
        return;
      }

      if (!isConnected) {
        setScreen((prev) =>
          prev.kind === 'VISHING_RESULT' && prev.requestId === requestId
            ? { ...prev, delivery: 'UNPAIRED' }
            : prev
        );
        return;
      }

      setScreen((prev) =>
        prev.kind === 'VISHING_RESULT' && prev.requestId === requestId
          ? { ...prev, delivery: 'sending' }
          : prev
      );
      try {
        await ensureSession?.();
        const result = await familyRequest<VishingAlertResponse>('alerts/vishing', {
          method: 'POST',
          body: JSON.stringify({ scenario, request_id: requestId } satisfies VishingAlertRequest),
        });
        if (result.alert_id) {
          setAlertId(result.alert_id);
          onRefreshRecentAlerts?.();
        }
        setScreen((prev) =>
          prev.kind === 'VISHING_RESULT' && prev.requestId === requestId
            ? { ...prev, delivery: result.alert_delivery, alertId: result.alert_id }
            : prev
        );
      } catch {
        setScreen((prev) =>
          prev.kind === 'VISHING_RESULT' && prev.requestId === requestId
            ? { ...prev, delivery: 'FAILED' }
            : prev
        );
      }
    },
    [deviceId, ensureSession, isConnected, onDemoAlert, onRefreshRecentAlerts]
  );

  const handleSelectVishingScenario = useCallback(
    (scenario: VishingScenarioKey) => {
      const requestId = crypto.randomUUID();
      const config = VISHING_SCENARIO_CONFIG[scenario];
      stopAllAudio();
      setHomeNotice(null);
      setDemoAlertId(null);
      setAlertId(null);
      setScreen({
        kind: 'VISHING_RESULT',
        scenario,
        delivery: onDemoAlert ? 'SENT' : isConnected ? 'sending' : 'UNPAIRED',
        requestId,
      });
      void speakText(config.elderMessage);
      void sendVishingAlert(scenario, requestId);
    },
    [isConnected, onDemoAlert, sendVishingAlert, speakText, stopAllAudio]
  );

  // Luồng Safe Gatekeeper: Nếu link AN TOÀN (LOW), tự động mở URL sau 1.2 giây
  useEffect(() => {
    if (onDemoAlert || screen.kind !== 'URL_RESULT') {
      return;
    }
    if (getEffectiveTier(screen.data) !== 'LOW') {
      return;
    }

    const safeHref = sanitizeExternalHref(screen.data.normalized_url || screen.target);
    if (!safeHref) {
      return;
    }

    const activeScanId = screen.scanId;
    if (autoOpenedScanIdRef.current === activeScanId) {
      return;
    }

    const timer = window.setTimeout(async () => {
      autoOpenedScanIdRef.current = activeScanId;
      let status: 'ready' | 'opened' = 'ready';
      if (Capacitor.isNativePlatform()) {
        try {
          await approvedLinks.open({ url: safeHref });
          status = 'opened';
        } catch {
          // The explicit open action can explain why the handoff failed.
        }
      } else {
        window.open(safeHref, '_blank', 'noopener,noreferrer');
      }
      if (requestSeqRef.current === activeScanId) setRedirectNotice({ scanId: activeScanId, status });
    }, 1200);

    return () => {
      window.clearTimeout(timer);
    };
  }, [onDemoAlert, screen]);

  const handleExternalLink = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!Capacitor.isNativePlatform()) return;
    event.preventDefault();
    void approvedLinks.open({ url: event.currentTarget.href }).catch(() => {
      setHomeNotice('Chưa mở được trang. Bác kiểm tra xem máy có cài thêm trình duyệt rồi thử lại nhé.');
    });
  };

  // Nhận trigger từ DemoScenarioBar hoặc từ Android Intent Filter (`?url=`)
  useEffect(() => {
    if (!externalTrigger || externalTrigger.id === lastTriggerIdRef.current) {
      return;
    }
    lastTriggerIdRef.current = externalTrigger.id;

    queueMicrotask(() => {
      if (externalTrigger.inputType === 'URL') {
        void runUrlAnalysis(externalTrigger.inputValue, externalTrigger.label, undefined, externalTrigger.contextText);
      } else if (externalTrigger.inputType === 'IMAGE') {
        runDemoImageSample(externalTrigger.inputValue);
      } else {
        void runSearchAnalysis(externalTrigger.inputValue, externalTrigger.label);
      }
    });
  }, [externalTrigger, runDemoImageSample, runSearchAnalysis, runUrlAnalysis]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
      revokeImagePreview();
    };
  }, [revokeImagePreview]);

  const handleSmartSubmit = useCallback(
    (rawValue?: string) => {
      const candidate = (rawValue ?? assistantInput).trim();
      if (!candidate) {
        inputRef.current?.focus();
        setHomeNotice('Bác hãy dán đường link, tin nhắn hoặc SĐT/STK vào ô phía trên nhé.');
        return;
      }
      const detected = detectSmartInput(candidate);
      if (detected.inputType === 'URL') {
        void runUrlAnalysis(detected.value, undefined, undefined, detected.contextText);
      } else {
        void runSearchAnalysis(detected.value);
      }
    },
    [assistantInput, runSearchAnalysis, runUrlAnalysis]
  );

  /**
   * Nút chính "Dán & Kiểm tra ngay":
   * - Nếu ô nhập đã có nội dung: kiểm tra ngay lập tức.
   * - Nếu ô nhập đang trống: tự đọc clipboard và chạy kiểm tra ngay chỉ bằng 1 chạm.
   */
  const handlePrimaryPasteAndCheck = useCallback(async () => {
    primeVietnameseTTS();
    setHomeNotice(null);
    const existing = assistantInput.trim();
    if (existing) {
      handleSmartSubmit(existing);
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
      try {
        const clipText = (await navigator.clipboard.readText()).trim();
        if (clipText) {
          setAssistantInput(clipText);
          handleSmartSubmit(clipText);
          return;
        }
      } catch {
        // Nếu trình duyệt chặn đọc clipboard tự động, chuyển sang nhắc dán thủ công vào ô
      }
    }

    inputRef.current?.focus();
    setHomeNotice('Bác chạm giữ vào ô nhập rồi chọn "Dán", sau đó bấm Kiểm tra nhé.');
  }, [assistantInput, handleSmartSubmit]);

  const handleVoiceSearchToggle = useCallback(() => {
    setHomeNotice(null);
    stopAllAudio();

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const controller = createVietnameseSpeechRecognition({
      onStart: () => {
        setIsListening(true);
        setHomeNotice('Đang lắng nghe... Bác cứ đọc câu hỏi muốn tìm nhé.');
      },
      onResult: (transcript) => {
        setIsListening(false);
        setAssistantInput(transcript);
        setHomeNotice(null);
        handleSmartSubmit(transcript);
      },
      onError: (friendlyMessage) => {
        setIsListening(false);
        setHomeNotice(friendlyMessage);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    recognitionRef.current = controller;
    controller.start();
  }, [handleSmartSubmit, isListening, stopAllAudio]);

  const handleRequestCompanionHelp = async (target: string, analysis: AIAnalysisResult, receipt?: string) => {
    if (helpStatus === 'sending' || helpStatus === 'sent') return;
    const seq = requestSeqRef.current;
    if (onDemoAlert) {
      const alert = createDemoAlert(deviceId, target, analysis, 'ELDER_HELP_REQUEST');
      setDemoAlertId(alert.id);
      onDemoAlert(alert);
      setHelpStatus('sent');
      return;
    }
    if (!receipt) return;
    setHelpStatus('sending');
    setHelpErrorMessage(null);
    try {
      const payload: CompanionHelpRequest = { receipt, target_value: target };
      const result = await familyRequest<CompanionHelpResponse>('companion/request-help', {
        method: 'POST', body: JSON.stringify(payload),
      });
      if (seq !== requestSeqRef.current) return;
      setAlertId(result.alert.id);
      setCompanionResolution(result.alert.status);
      setHelpStatus('sent');
      onRefreshRecentAlerts?.();
    } catch (error) {
      if (seq !== requestSeqRef.current) return;
      setHelpStatus('error');
      setHelpErrorMessage(messageFor(error, 'Chưa gửi được cảnh báo. Bác có thể bấm gửi lại.'));
    }
  };

  const loadApprovedSearchResults = async (query: string, overrideAlertId?: string) => {
    if (onDemoAlert) {
      setApprovedResults(getDemoSearchResults(query));
      return;
    }

    const effectiveAlertId = overrideAlertId ?? alertId;
    if (!effectiveAlertId) return;
    const seq = requestSeqRef.current;
    setReviewResultsStatus('loading');
    try {
      const data = await familyRequest<AnalyzeSearchResponse>('analyze-search', {
        method: 'POST',
        body: JSON.stringify({ query, approved_alert_id: effectiveAlertId } satisfies AnalyzeSearchRequest),
      });
      if (seq === requestSeqRef.current) {
        setApprovedResults(data.results);
        setReviewResultsStatus('idle');
      }
    } catch {
      if (seq === requestSeqRef.current) setReviewResultsStatus('error');
    }
  };

  const openApprovedRecentItem = (item: ElderRecentAlert) => {
    if (/^https?:\/\//i.test(item.target_value)) {
      void runUrlAnalysis(item.target_value);
      return;
    }
    const seq = ++requestSeqRef.current;
    setAlertId(item.id);
    setCompanionResolution('MARKED_SAFE');
    setShowBasicResults(true);
    setApprovedResults(null);
    setScreen({
      kind: 'SCANNING',
      scanId: seq,
      inputType: 'SEARCH',
      target: item.target_value,
    });
    if (onDemoAlert) {
      const results = getDemoSearchResults(item.target_value);
      const demoAnalysis = getDemoAnalysis('SEARCH', item.target_value) ?? {
        risk_score: 55,
        risk_level: 'MEDIUM',
        category: item.category,
        is_apk_or_malware: false,
        action: 'WARN_AND_OFFER_HELP',
        friendly_explanation_elder: 'Người thân đã xem và xác nhận nội dung này có thể tham khảo.',
        companion_alert_title: item.title,
        companion_empathy_tip: '',
      };
      setApprovedResults(results);
      setScreen({
        kind: 'SEARCH_RESULT',
        scanId: seq,
        target: item.target_value,
        data: { query: item.target_value, analysis: demoAnalysis, results, source: 'DEMO', alert_created: false, latency_ms: 0 },
      });
      return;
    }
    void (async () => {
      try {
        const data = await familyRequest<AnalyzeSearchResponse>('analyze-search', {
          method: 'POST',
          body: JSON.stringify({ query: item.target_value, approved_alert_id: item.id } satisfies AnalyzeSearchRequest),
        });
        if (seq !== requestSeqRef.current) return;
        setApprovedResults(data.results);
        setScreen({ kind: 'SEARCH_RESULT', scanId: seq, target: data.query || item.target_value, data });
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setHomeNotice(messageFor(err, 'Chưa tải được kết quả đã duyệt. Bác thử lại nhé.'));
        setScreen({ kind: 'HOME' });
      }
    })();
  };

  const renderSearchResultCards = (results: SearchResultItem[]) => {
    if (results.length === 0) {
      return (
        <div className="rounded-2xl bg-surface p-5 text-center">
          <p className="text-[18px] leading-relaxed text-muted">
            Chưa tìm thấy kết quả phù hợp. Bác thử lại với từ khóa ngắn gọn hơn nhé.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-2.5">
        {results.map((item, idx) => {
          const domainLabel = item.displayLink || extractDisplayDomain(item.link);
          return (
            <button
              key={`${item.link}-${idx}`}
              type="button"
              onClick={() => void runUrlAnalysis(item.link)}
              className="w-full cursor-pointer rounded-2xl bg-surface p-4 text-left transition-colors hover:bg-safe-soft/70"
            >
              <span className="flex items-center gap-1.5 text-[18px] font-semibold text-safe-dark">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{domainLabel}</span>
              </span>
              <span className="mt-1 block text-[19px] font-bold leading-snug text-foreground">
                {item.title}
              </span>
              {item.snippet ? (
                <span className="mt-1 line-clamp-2 block text-[18px] leading-relaxed text-muted">
                  {item.snippet}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    );
  };

  const isListeningText = (text: string) => {
    const normalized = text.replace(/\s+/g, ' ').trim();
    return Boolean(normalized) && activeText === normalized && (isSpeaking || isTtsLoading);
  };

  const renderSafeAudioButton = (text: string) => {
    const listening = isListeningText(text);
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => toggleSpeakText(text)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-safe/30 bg-safe-soft px-3 py-2 text-[17px] font-bold text-safe-dark transition-colors hover:bg-[#cfeae0]"
        >
          {listening ? <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" /> : <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />}
          <span>{listening ? 'Dừng đọc' : autoplayBlocked ? 'Bấm để nghe giải thích' : 'Nghe giải thích'}</span>
        </button>
        {audioError ? (
          <p role="status" className="text-center text-[15px] text-muted">
            Chưa phát được giọng đọc lúc này. Bác vui lòng đọc thông báo ở trên nhé.
          </p>
        ) : null}
      </div>
    );
  };

  const renderRiskResult = (
    inputType: InputType | 'IMAGE',
    target: string,
    analysis: AIAnalysisResult,
    result: AnalyzeUrlResponse | AnalyzeSearchResponse | AnalyzeImageResponse
  ) => {
    const high = getEffectiveTier(analysis) === 'HIGH';
    const urlApproval = 'companion_approved' in result && Boolean(result.companion_approved);
    const safeReview = !high && (companionResolution === 'MARKED_SAFE' || urlApproval);
    const confirmedScam = companionResolution === 'CONFIRMED_SCAM';
    const search = 'results' in result ? result : null;
    const canContinue = !high && !confirmedScam && (safeReview || protectionLevel === 'BASIC');
    const urlTarget =
      inputType === 'URL'
        ? target
        : 'detected_qr_url' in result && result.detected_qr_url
          ? result.detected_qr_url
          : null;
    const href = urlTarget && canContinue ? sanitizeExternalHref(urlTarget) : null;
    const demoPreview = Boolean(onDemoAlert && href && new URL(href).hostname.endsWith('.example'));
    const explanation = analysis.friendly_explanation_elder || 'Nội dung có dấu hiệu rủi ro. Bác nên kiểm tra thêm cùng người thân.';
    const listening = activeText === explanation.replace(/\s+/g, ' ').trim() && (isSpeaking || isTtsLoading);
    const sent = (high && (result.alert_created || helpStatus === 'sent')) || (!high && helpStatus === 'sent' && isConnected);
    const maySend = Boolean(onDemoAlert || result.alert_receipt);
    const showInvite = Boolean(onOpenConnection && !isConnected && !sent);
    const reviewedResults = safeReview ? approvedResults : search?.results;
    const needsSearch = !safeReview && search?.search_performed === false;

    return (
      <section aria-labelledby="risk-title" className="flex flex-1 flex-col gap-4 py-2">
        <div role={high ? 'alert' : 'status'} className="space-y-3">
          <div className="flex items-center gap-3.5">
            <FaceIDAssistant state="danger" tone="danger" speakingActive={listening && isSpeaking} size="md" />
            <div className="min-w-0">
              <h2 id="risk-title" className="text-[23px] font-bold leading-tight text-warn-dark">
                {high
                  ? inputType === 'URL'
                    ? 'Đã chặn trang nguy hiểm'
                    : inputType === 'IMAGE'
                      ? 'Ảnh có dấu hiệu lừa đảo'
                      : 'Tin nhắn có nguy cơ lừa đảo'
                  : 'Cần kiểm tra trước khi xem'}
              </h2>
              <p className="mt-1 break-words text-[16px] font-semibold text-muted">
                {inputType === 'IMAGE' ? target : formatCompactTarget(inputType, target)}
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-warn-soft px-4 py-3">
            <p className="text-[18px] leading-snug">{explanation}</p>
            {result.source === 'FALLBACK_SAFE' ? <p className="mt-1 text-[15px] font-semibold text-warn-dark">Đang dùng quy tắc kiểm tra dự phòng.</p> : null}
          </div>
        </div>

        <div className="space-y-2">
          {confirmedScam ? <p role="status" className="rounded-xl bg-warn-soft px-3 py-2 text-[17px] font-semibold text-warn-dark">{shortCompanion} đã xác nhận đây là lừa đảo. Bác yên tâm quay về nhé.</p>
            : safeReview ? <p role="status" className="rounded-xl bg-safe-soft px-3 py-2 text-[17px] font-semibold text-safe-dark">{shortCompanion} đã xem và xác nhận an toàn.</p>
            : sent ? <p role="status" className="rounded-xl bg-safe-soft px-3 py-2 text-[17px] text-safe-dark">{high ? 'Đã gửi cảnh báo' : 'Đã gửi lời nhờ'} cho {shortCompanion}.</p>
            : showInvite ? <p className="text-[16px] leading-snug text-muted">{high ? 'Chưa có người đồng hành nhận cảnh báo.' : 'Bác có thể mời người thân để nhờ xem nội dung này.'}</p>
            : high && result.alert_delivery === 'FAILED' ? <p className="text-[16px] leading-snug text-warn-dark">Chưa gửi được cảnh báo. Bác có thể gửi lại.</p>
            : high && result.alert_delivery === 'UNPAIRED' && !isConnected ? <p className="text-[16px] leading-snug text-muted">Cảnh báo này được giữ trên máy của bác.</p>
            : high && result.alert_delivery === 'UNPAIRED' && isConnected ? <p role="status" className="text-[16px] leading-snug text-safe-dark">Đã kết nối với {shortCompanion}. Bác có thể kiểm tra lại để gửi cảnh báo này cho {shortCompanion}.</p>
            : !high ? <p className="text-[16px] leading-snug text-muted">Khi bác gửi nhờ, người thân sẽ thấy tên miền hoặc một đoạn ngắn của nội dung.</p> : null}
          {showInvite ? (
            <button type="button" data-family-trigger className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-safe-soft px-3 py-2 text-center text-[17px] font-bold text-safe-dark" onClick={onOpenConnection}>
              <Users className="h-5 w-5 shrink-0" aria-hidden="true" /> Mời người thân
            </button>
          ) : null}
          {!showInvite && !sent && !confirmedScam && !safeReview && high && result.alert_delivery === 'UNPAIRED' && isConnected && inputType !== 'IMAGE' ? (
            <button type="button" onClick={() => void (inputType === 'URL' ? runUrlAnalysis(target) : runSearchAnalysis(target))}
              className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-warn px-3 py-2 text-center text-[17px] font-bold text-white hover:bg-warn-dark">
              <HeartHandshake className="h-5 w-5 shrink-0" aria-hidden="true" />
              Kiểm tra lại để gửi cảnh báo
            </button>
          ) : null}
          {!showInvite && !sent && !confirmedScam && !safeReview && maySend && (!high || result.alert_delivery === 'FAILED') ? (
            <button type="button" disabled={helpStatus === 'sending'} onClick={() => void handleRequestCompanionHelp(urlTarget || target, analysis, result.alert_receipt)}
              className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-warn px-3 py-2 text-center text-[17px] font-bold text-white disabled:opacity-60">
              <HeartHandshake className="h-5 w-5 shrink-0" aria-hidden="true" />
              {helpStatus === 'sending' ? 'Đang gửi…' : high ? 'Gửi lại cảnh báo' : helpStatus === 'error' ? 'Thử gửi lại' : 'Gửi nhờ ' + shortCompanion + ' xem giúp'}
            </button>
          ) : null}
          {helpErrorMessage ? <p role="alert" className="text-[16px] text-warn-dark">{helpErrorMessage}</p> : null}
          {statusError ? <p role="status" className="text-[15px] text-muted">Đang kết nối lại để nhận phản hồi.</p> : null}

          <button type="button" onClick={() => toggleSpeakText(explanation)} className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-[17px] font-bold text-warn-dark hover:bg-warn-soft">
            {listening ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
            {listening ? 'Dừng đọc' : autoplayBlocked ? 'Bấm để nghe giải thích' : 'Nghe lại'}
          </button>
          {audioError ? <p role="status" className="text-[15px] text-muted">Chưa phát được giọng đọc. Bác có thể đọc lời giải thích ở trên.</p> : null}
        </div>

        {href ? (
          <a href={demoPreview ? '#demo-preview' : href}
            onClick={demoPreview ? (event) => { event.preventDefault(); setPreviewOpened(true); } : handleExternalLink}
            target={demoPreview ? undefined : '_blank'} rel="noopener noreferrer"
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-safe-soft px-3 py-2 text-center text-[17px] font-bold text-safe-dark">
            {safeReview ? 'Mở trang ngay' : 'Đã đọc lưu ý, vẫn mở trang'} <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
          </a>
        ) : null}
        {previewOpened && demoPreview ? <p id="demo-preview" role="status" className="text-[16px] text-safe-dark">Đã mở trang mẫu trong phiên demo.</p> : null}

        {search && canContinue && search.can_browse !== false ? (
          <div className="space-y-2">
            <button type="button" disabled={reviewResultsStatus === 'loading'}
              onClick={() => {
                if (safeReview && !approvedResults) {
                  setShowBasicResults(true);
                  void loadApprovedSearchResults(target);
                } else if (needsSearch) void runSearchAnalysis(target);
                else setShowBasicResults((previous) => !previous);
              }}
              className="min-h-12 w-full cursor-pointer rounded-xl bg-safe-soft px-3 py-2 text-[17px] font-bold text-safe-dark">
              {safeReview && !approvedResults ? reviewResultsStatus === 'loading' ? 'Đang tải kết quả…' : 'Xem kết quả đã duyệt'
                : needsSearch ? 'Kiểm tra lại ở chế độ Cơ bản'
                : showBasicResults ? 'Ẩn danh sách kết quả' : reviewedResults?.length ? 'Xem ' + reviewedResults.length + ' kết quả' : 'Xem kết quả'}
            </button>
            {reviewResultsStatus === 'error' ? <p role="alert" className="text-[16px] text-warn-dark">Chưa tải được kết quả. Bác thử lại nhé.</p> : null}
            {showBasicResults && reviewedResults && !needsSearch ? renderSearchResultCards(reviewedResults) : null}
          </div>
        ) : null}
        <button type="button" onClick={goHome} className="mt-auto flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[18px] font-bold text-white hover:bg-safe-dark">
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" /> Quay về an toàn
        </button>
      </section>
    );
  };

  const screenContent = (
    <div
      className={
        standalone
          ? 'mx-auto flex min-h-dvh w-full max-w-md flex-col px-3.5 pb-6 pt-4'
          : 'relative flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 pb-4 pt-3'
      }
    >
      {screen.kind !== 'HOME' ? (
        <>
          <p aria-live="polite" className="mb-3 text-[15px] font-semibold text-safe-dark">Lá chắn đang bật · {modeLabel}</p>
          {homeNotice ? <p role="alert" className="mb-3 rounded-xl bg-warn-soft px-3 py-2 text-[18px] text-warn-dark">{homeNotice}</p> : null}
        </>
      ) : null}
      {/* MÀN HÌNH 1: TRANG CHỦ SAFE GATEKEEPER (Tối giản, chuẩn Mobile) */}
      {screen.kind === 'HOME' ? (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-4">
            {/* 1. HEADER: Logo CleanTap + Tên ứng dụng + "Lá chắn đang bật" + nút loa "Nghe hướng dẫn" */}
            <header className="space-y-1.5 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Image
                    src="/logo.png"
                    alt="Logo Chạm An Tâm"
                    width={36}
                    height={36}
                    unoptimized
                    priority
                    className="h-9 w-9 shrink-0 rounded-xl object-contain"
                  />
                  <h1 className="text-[21px] font-bold leading-none tracking-[-0.02em] text-foreground min-[380px]:text-[22px]">
                    Chạm An Tâm
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() => toggleSpeakText(guideSpeechText)}
                  aria-label="Nghe hướng dẫn sử dụng"
                  className={`inline-flex min-h-[48px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-2 text-[14px] font-semibold transition-colors ${
                    isGuideSpeaking
                      ? 'bg-safe text-white hover:bg-safe-dark'
                      : 'border border-border bg-surface text-safe-dark hover:bg-safe-soft'
                  }`}
                >
                  {isGuideSpeaking ? (
                    <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isGuideSpeaking ? 'Dừng đọc' : 'Nghe hướng dẫn'}</span>
                </button>
              </div>

              <p className="flex items-center gap-2 text-[16px] font-medium leading-snug text-muted">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-safe-accent"
                  aria-hidden="true"
                />
                <span aria-live="polite">Lá chắn đang bật · {modeLabel}</span>
              </p>
            </header>
            {audioError ? <p role="status" className="text-[16px] text-muted">Chưa phát được giọng đọc. Bác có thể dán đường link hoặc tin nhắn vào ô bên dưới.</p> : null}

            {/* Thanh phản hồi cảm xúc nhẹ khi đang phát giọng hướng dẫn */}
            {isGuideSpeaking ? (
              <div
                role="status"
                className="flex items-center gap-3 rounded-2xl bg-safe-soft px-3.5 py-2.5 text-[18px] font-medium text-safe-dark"
              >
                <FaceIDAssistant state="speaking" tone="safe" speakingActive size="sm" />
                <span>Chạm An Tâm đang đọc hướng dẫn cho bác...</span>
              </div>
            ) : null}

            {/* Thông báo nhắc nhẹ khi cần */}
            {homeNotice ? (
              <div
                role="status"
                className="flex items-start justify-between gap-2 rounded-2xl bg-warn-soft px-4 py-3 text-[18px] leading-snug text-foreground"
              >
                <span>{homeNotice}</span>
                <button
                  type="button"
                  aria-label="Đóng thông báo"
                  onClick={() => setHomeNotice(null)}
                  className="inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface/70"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ) : null}

            {/* 2. KHỐI TRUNG TÂM: 1 thanh nhập liệu duy nhất + "Dán & Kiểm tra ngay" + Ảnh/QR & Giọng nói */}
            <div className="space-y-3 rounded-3xl bg-surface p-4 shadow-[0_8px_24px_-12px_rgba(22,21,20,0.08)]">
              <label
                htmlFor="elder-smart-assistant"
                className="block text-[18px] font-bold leading-snug text-foreground"
              >
                Kiểm tra link, tin nhắn hoặc SĐT/STK
              </label>

              <div className="relative">
                <textarea
                  ref={inputRef}
                  id="elder-smart-assistant"
                  rows={2}
                  maxLength={4096}
                  value={assistantInput}
                  onChange={(e) => setAssistantInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleSmartSubmit();
                    }
                  }}
                  placeholder="Dán link, tin nhắn, SĐT hoặc STK"
                  className="min-h-[68px] w-full resize-none rounded-2xl bg-background px-3.5 py-2.5 pr-13 text-[18px] leading-snug text-foreground placeholder:text-muted/85 transition-colors focus:bg-surface-muted/60"
                />
                {assistantInput ? (
                  <button
                    type="button"
                    aria-label="Xóa nội dung đã nhập"
                    onClick={() => {
                      setAssistantInput('');
                      setHomeNotice(null);
                    }}
                    className="absolute right-1.5 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface"
                  >
                    <X className="h-5 w-5" />
                  </button>
                ) : null}
              </div>

              {/* Nút chính nổi bật (>= 54px): "Dán & Kiểm tra ngay" */}
              <button
                type="button"
                onClick={() => void handlePrimaryPasteAndCheck()}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3 text-center text-[19px] font-bold text-white transition-colors hover:bg-safe-dark active:scale-[0.99]"
              >
                {assistantInput.trim() ? (
                  (() => {
                    const detected = detectSmartInput(assistantInput);
                    const isPhoneOrAccount =
                      detected.inputType === 'SEARCH' && looksLikePhoneOrBankInput(assistantInput);
                    const looksLikeMessage =
                      detected.inputType === 'SEARCH' &&
                      !isPhoneOrAccount &&
                      (assistantInput.trim().split(/\s+/).length >= 10 ||
                        /(otp|chuyển\s*khoản|công\s*an|khóa\s*tài\s*khoản|trúng\s*thưởng|nhận\s*quà)/i.test(
                          assistantInput
                        ));
                    return (
                      <>
                        {detected.inputType === 'URL' || looksLikeMessage || isPhoneOrAccount ? (
                          <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
                        ) : (
                          <Search className="h-6 w-6 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {detected.inputType === 'URL'
                            ? 'Kiểm tra đường link ngay'
                            : isPhoneOrAccount
                              ? 'Kiểm tra số / tài khoản ngay'
                              : looksLikeMessage
                                ? 'Kiểm tra tin nhắn ngay'
                                : 'Tìm kiếm an toàn ngay'}
                        </span>
                      </>
                    );
                  })()
                ) : (
                  <>
                    <ClipboardPaste className="h-6 w-6 shrink-0" aria-hidden="true" />
                    <span>Dán &amp; Kiểm tra ngay</span>
                  </>
                )}
              </button>

              <p className="text-center text-[15px] leading-snug text-muted">
                Hoặc từ Zalo, Tin nhắn, chọn <strong className="font-semibold text-foreground">Chia sẻ → Chạm An Tâm</strong>.
              </p>
            </div>

            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void runImageAnalysis(file);
              }}
            />

            <div className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2 min-[355px]:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    primeVietnameseTTS();
                    if (onDemoAlert) {
                      runDemoImageSample();
                      return;
                    }
                    imageInputRef.current?.click();
                  }}
                  className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-safe/25 bg-safe-soft px-3 py-2 text-center text-[16px] font-bold text-safe-dark transition-colors hover:bg-[#cfeae0]"
                >
                  <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Ảnh / Mã QR</span>
                </button>

                {/* Nút phụ nhẹ nhàng: "Nói để tìm" */}
                <button
                  type="button"
                  onClick={handleVoiceSearchToggle}
                  className={`flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 py-2 text-center text-[16px] font-bold transition-colors ${
                    isListening
                      ? 'bg-warn text-white hover:bg-warn-dark'
                      : 'border border-safe/25 bg-safe-soft text-safe-dark hover:bg-[#cfeae0]'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Đang nghe... (Dừng)</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Nói để tìm</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  setHomeNotice(null);
                  setScreen({ kind: 'VISHING_CHECK' });
                }}
                className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-warn/25 bg-warn-soft px-3 py-2 text-center text-[16px] font-bold text-warn-dark transition-colors hover:bg-[#ffe5d0]"
              >
                <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Đang nghe cuộc gọi lạ?</span>
              </button>

              {onOpenConnection ? (
                <button
                  type="button"
                  data-family-trigger
                  onClick={onOpenConnection}
                  className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-center text-[16px] font-bold text-safe-dark transition-colors hover:bg-safe-soft"
                >
                  <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{isConnected ? 'Kết nối gia đình' : 'Mời người thân'}</span>
                </button>
              ) : null}
            </div>

            {connectionPanel}

            {visibleRecentAlerts.length > 0 ? (
              <section aria-labelledby="elder-recent-feedback" className="space-y-2 rounded-2xl border border-border bg-surface p-3.5">
                <h2 id="elder-recent-feedback" className="text-[17px] font-bold text-foreground">
                  Phản hồi từ {shortCompanion}
                </h2>
                <div className="space-y-2">
                  {visibleRecentAlerts.map((item) => {
                    const isMarkedSafe = item.status === 'MARKED_SAFE' && item.risk_level === 'MEDIUM';
                    const isConfirmedScam = item.status === 'CONFIRMED_SCAM';
                    const isUrlItem = /^https?:\/\//i.test(item.target_value);
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl px-3 py-2.5 text-[16px] ${
                          isMarkedSafe ? 'bg-safe-soft text-safe-dark' : isConfirmedScam ? 'bg-warn-soft text-warn-dark' : 'bg-surface-muted text-foreground'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {isMarkedSafe ? (
                            <CheckCircle2 className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                          ) : isConfirmedScam ? (
                            <ShieldAlert className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <HeartHandshake className="mt-1 h-4 w-4 shrink-0 text-safe-dark" aria-hidden="true" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="break-words font-bold leading-snug">
                              {isMarkedSafe
                                ? `${shortCompanion} đã xác nhận an toàn`
                                : isConfirmedScam
                                  ? `${shortCompanion} xác nhận nên tránh`
                                  : `Đang chờ ${shortCompanion} xem giúp`}
                            </p>
                            <p className="mt-0.5 break-words text-[15px] opacity-90">{item.target_value}</p>
                          </div>
                        </div>
                        {isMarkedSafe ? (
                          <button
                            type="button"
                            onClick={() => openApprovedRecentItem(item)}
                            className="mt-2 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-safe px-3 py-2 text-[16px] font-bold text-white hover:bg-safe-dark"
                          >
                            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{isUrlItem ? 'Kiểm tra & mở trang' : 'Xem kết quả đã duyệt'}</span>
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {/* 3. KHU VỰC VÙNG XANH TIN CẬY: Lưới 2x2 thoáng mắt (Equal edges) */}
            <div className="space-y-2.5">
              <h2 className="text-[19px] font-bold tracking-[-0.015em] text-foreground">
                Vùng Xanh tin cậy
              </h2>

              <div className="grid grid-cols-2 gap-3">
                {SAFE_ZONE_SHORTCUTS.map(({ id, name, url, Icon, iconBgClass }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      primeVietnameseTTS();
                      void runUrlAnalysis(url, name);
                    }}
                    className="flex min-h-[86px] min-w-0 cursor-pointer flex-col justify-between rounded-2xl bg-surface p-3.5 text-left shadow-[0_4px_14px_-6px_rgba(22,21,20,0.07)] transition-transform hover:-translate-y-0.5 active:scale-[0.99]"
                  >
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${iconBgClass}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="mt-1.5 block w-full break-words text-[18px] font-bold leading-snug text-foreground">
                      {name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* MÀN HÌNH 2: ĐANG QUÉT LINK — Thẻ nổi gọn gàng chứa FaceIDAssistant (scanning) */}
      {screen.kind === 'SCANNING' ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-1 flex-col items-center justify-center py-4"
        >
          <div className="w-full space-y-5 rounded-3xl bg-surface p-6 text-center shadow-[0_12px_32px_-14px_rgba(22,21,20,0.1)]">
            <div className="flex justify-center">
              <FaceIDAssistant state="scanning" size="lg" />
            </div>

            <div className="space-y-1.5">
              {screen.scenarioLabel === 'Vừa chia sẻ' ? <p className="text-[15px] font-semibold text-safe-dark">Vừa chia sẻ vào Chạm An Tâm</p> : null}
              <p className="text-[21px] font-bold leading-snug text-foreground">
                {screen.inputType === 'IMAGE'
                  ? 'Đang kiểm tra ảnh và mã QR...'
                  : screen.inputType === 'URL'
                    ? 'Đang kiểm tra đường link...'
                    : screen.scenarioLabel === 'Vừa chia sẻ' || screen.target.trim().split(/\s+/).length >= 10
                      ? 'Đang kiểm tra tin nhắn...'
                      : 'Đang tìm thông tin sạch...'}
              </p>
              <p className="break-words text-[18px] font-semibold text-safe-dark">
                {screen.inputType === 'IMAGE' ? screen.target : formatCompactTarget(screen.inputType, screen.target)}
              </p>
              <p className="text-[18px] text-muted">
                Chạm An Tâm đang xem kỹ cho bác, chờ một chút nhé.
              </p>
            </div>

            <button
              type="button"
              onClick={goHome}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface-muted px-4 py-3 text-[18px] font-semibold text-foreground transition-colors hover:bg-border/60"
            >
              <span>Hủy kiểm tra</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* MÀN HÌNH 3A: KẾT QUẢ KIỂM TRA ĐƯỜNG LINK */}
      {screen.kind === 'URL_RESULT' ? (
        (() => {
          const tier = getEffectiveTier(screen.data);
          if (tier !== 'LOW') return renderRiskResult('URL', screen.target, screen.data, screen.data);

          // LOW / AN TOÀN: FaceIDAssistant -> safe (tích xanh) + "Trang này an toàn, đang mở..." + tự mở sau 1.2s
          const safeHref = sanitizeExternalHref(screen.data.normalized_url || screen.target);
          const displayDomain = extractDisplayDomain(
            screen.data.normalized_url || screen.target
          );
          const redirectStatus =
            redirectNotice?.scanId === screen.scanId ? redirectNotice.status : 'counting';
          const safeUrlExplanation =
            screen.data.friendly_explanation_elder ||
            'Trang chính thống và an toàn. Bác yên tâm đọc tin tức bình thường nhé.';
          const safeUrlListening = isListeningText(safeUrlExplanation);

          return (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-1 flex-col justify-between gap-4 py-2"
            >
              <div className="space-y-4 rounded-3xl bg-surface p-5 shadow-[0_12px_32px_-14px_rgba(22,21,20,0.09)]">
                <div className="flex items-center gap-3.5">
                  <FaceIDAssistant state="safe" speakingActive={safeUrlListening && isSpeaking} size="md" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[23px] font-bold leading-snug tracking-[-0.02em] text-foreground">
                      {redirectStatus === 'opened'
                        ? 'Đã mở trang an toàn'
                        : onDemoAlert ? 'Trang mẫu trong danh sách tin cậy' : 'Trang này có thể mở'}
                    </h2>
                    <p className="mt-0.5 break-words text-[18px] font-semibold text-safe-dark">
                      {displayDomain}
                    </p>
                  </div>
                </div>

                {/* Thanh tiến trình tự động mở 1.2 giây */}
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-safe-soft"
                  aria-hidden="true"
                >
                  <motion.div
                    key={screen.scanId}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 1.15, ease: 'easeOut' }}
                    style={{ transformOrigin: '0% 50%' }}
                    className="h-full w-full rounded-full bg-safe-accent"
                  />
                </div>

                <p className="text-[18px] leading-relaxed text-muted">
                  {screen.data.source === 'FALLBACK_SAFE' && 'Đã dùng quy tắc kiểm tra dự phòng. '}
                  {redirectStatus === 'ready'
                    ? 'Nếu trang chưa mở, bác có thể bấm nút bên dưới.'
                    : safeUrlExplanation}
                </p>

                {renderSafeAudioButton(safeUrlExplanation)}

                {safeHref ? (
                  <a
                    href={safeHref}
                    onClick={handleExternalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3.5 text-[19px] font-bold text-white transition-colors hover:bg-safe-dark"
                  >
                    <span>
                      {redirectStatus === 'opened' ? 'Mở lại trang này' : 'Mở trang ngay'}
                    </span>
                    <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                  </a>
                ) : null}
              </div>

              <button
                type="button"
                onClick={goHome}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-surface-muted"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Quay về Chạm An Tâm</span>
              </button>
            </div>
          );
        })()
      ) : null}

      {/* MÀN HÌNH 3B: KẾT QUẢ TÌM KIẾM SẠCH */}
      {screen.kind === 'SEARCH_RESULT' ? (
        (() => {
          const tier = getEffectiveTier(screen.data.analysis);
          if (tier !== 'LOW') return renderRiskResult('SEARCH', screen.target, screen.data.analysis, screen.data);

          const safeSearchExplanation =
            screen.data.analysis.friendly_explanation_elder ||
            'Nội dung tìm kiếm này bình thường và an toàn. Bác cứ yên tâm xem kết quả nhé.';
          const safeSearchListening = isListeningText(safeSearchExplanation);

          return (
            <div className="space-y-3.5 py-1">
              <div className="flex items-center gap-3 rounded-2xl bg-safe-soft px-4 py-3.5">
                <FaceIDAssistant state="safe" speakingActive={safeSearchListening && isSpeaking} size="sm" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[20px] font-bold leading-tight text-safe-dark">
                    Kết quả tìm kiếm sạch
                  </h2>
                  <p className="mt-0.5 break-words text-[18px] font-medium text-foreground">
                    “{screen.target}”
                  </p>
                </div>
              </div>

              {renderSafeAudioButton(safeSearchExplanation)}
              {screen.data.source === 'FALLBACK_SAFE' ? <p className="text-[16px] text-muted">Đang dùng quy tắc kiểm tra dự phòng.</p> : null}
              {renderSearchResultCards(screen.data.results ?? [])}

              <button
                type="button"
                onClick={goHome}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-surface-muted"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Quay về Chạm An Tâm</span>
              </button>
            </div>
          );
        })()
      ) : null}

      {/* MÀN HÌNH 3C: KẾT QUẢ KIỂM TRA ẢNH CHỤP / MÃ QR */}
      {screen.kind === 'IMAGE_RESULT' ? (
        (() => {
          const tier = getEffectiveTier(screen.data.analysis);
          if (tier !== 'LOW') {
            return renderRiskResult('IMAGE', screen.data.target_label, screen.data.analysis, screen.data);
          }
          const qrHref = screen.data.detected_qr_url ? sanitizeExternalHref(screen.data.detected_qr_url) : null;
          const safeImageExplanation =
            screen.data.analysis.friendly_explanation_elder ||
            'Ảnh chụp và mã QR này chưa thấy dấu hiệu lừa đảo, bác cứ yên tâm nhé.';
          const safeImageListening = isListeningText(safeImageExplanation);
          return (
            <div role="status" aria-live="polite" className="flex flex-1 flex-col justify-between gap-4 py-2">
              <div className="space-y-4 rounded-3xl bg-surface p-5 shadow-[0_12px_32px_-14px_rgba(22,21,20,0.09)]">
                <div className="flex items-center gap-3.5">
                  <FaceIDAssistant state="safe" speakingActive={safeImageListening && isSpeaking} size="md" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[22px] font-bold leading-snug text-foreground">
                      Ảnh chưa thấy dấu hiệu lừa đảo
                    </h2>
                    <p className="mt-0.5 break-words text-[17px] font-semibold text-safe-dark">
                      {screen.data.target_label}
                    </p>
                  </div>
                </div>
                <p className="text-[18px] leading-relaxed text-muted">
                  {safeImageExplanation}
                </p>
                {renderSafeAudioButton(safeImageExplanation)}
                {qrHref ? (
                  <a
                    href={qrHref}
                    onClick={handleExternalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[18px] font-bold text-white hover:bg-safe-dark"
                  >
                    <span>Mở đường link trong mã QR</span>
                    <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
              <button
                type="button"
                onClick={goHome}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-surface-muted"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Quay về Chạm An Tâm</span>
              </button>
            </div>
          );
        })()
      ) : null}

      {/* MÀN HÌNH 4A: KIỂM TRA NHANH CUỘC GỌI LẠ */}
      {screen.kind === 'VISHING_CHECK' ? (
        <section aria-labelledby="vishing-check-title" className="flex flex-1 flex-col justify-between gap-4 py-1">
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-warn-soft px-4 py-3">
              <ShieldAlert className="h-7 w-7 shrink-0 text-warn-dark" aria-hidden="true" />
              <div className="min-w-0">
                <h2 id="vishing-check-title" className="text-[21px] font-bold leading-tight text-warn-dark">
                  Cuộc gọi đang có dấu hiệu nào?
                </h2>
                <p className="mt-0.5 text-[16px] text-foreground">
                  Bác chạm 1 ô đúng với điều người gọi vừa nói nhé:
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {(Object.keys(VISHING_SCENARIO_CONFIG) as VishingScenarioKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    primeVietnameseTTS();
                    handleSelectVishingScenario(key);
                  }}
                  className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 text-left text-[17px] font-bold leading-snug text-foreground shadow-[0_4px_14px_-6px_rgba(22,21,20,0.08)] transition-colors hover:bg-warn-soft"
                >
                  <span className="break-words">{VISHING_SCENARIO_CONFIG[key].label}</span>
                  <PhoneCall className="h-5 w-5 shrink-0 text-warn-dark" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={goHome}
            className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Quay về Chạm An Tâm</span>
          </button>
        </section>
      ) : null}

      {/* MÀN HÌNH 4B: CAN THIỆP BÌNH TĨNH KHI NGHE CUỘC GỌI NGHI LỪA ĐẢO (ZERO SCROLL 390x844) */}
      {screen.kind === 'VISHING_RESULT' ? (
        (() => {
          const cfg = VISHING_SCENARIO_CONFIG[screen.scenario];
          const vishingListening =
            activeText === cfg.elderMessage.replace(/\s+/g, ' ').trim() && (isSpeaking || isTtsLoading);
          const showInviteFromVishing = Boolean(onOpenConnection && !isConnected);
          return (
            <section aria-labelledby="vishing-result-title" className="flex flex-1 flex-col gap-3.5 py-2">
              <div role="alert" className="space-y-3">
                <div className="flex items-center gap-3.5">
                  <FaceIDAssistant state="danger" tone="danger" speakingActive={vishingListening && isSpeaking} size="md" />
                  <div className="min-w-0">
                    <h2 id="vishing-result-title" className="text-[22px] font-bold leading-tight text-warn-dark">
                      Bác hãy cúp máy ngay
                    </h2>
                    <p className="mt-0.5 text-[16px] font-semibold text-muted">
                      Cảnh báo cuộc gọi lừa đảo
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl bg-warn-soft px-4 py-3">
                  <p className="text-[18px] leading-snug text-foreground">{cfg.elderMessage}</p>
                </div>
              </div>

              <div className="space-y-2">
                {screen.delivery === 'SENT' ? (
                  <p role="status" className="rounded-xl bg-safe-soft px-3 py-2 text-[17px] font-semibold text-safe-dark">
                    Đã báo khẩn cho {shortCompanion} gọi lại hỗ trợ bác.
                  </p>
                ) : screen.delivery === 'sending' ? (
                  <p role="status" className="rounded-xl bg-surface-muted px-3 py-2 text-[17px] text-foreground">
                    Đang báo cho {shortCompanion} gọi lại cho bác…
                  </p>
                ) : screen.delivery === 'FAILED' ? (
                  <button
                    type="button"
                    onClick={() => void sendVishingAlert(screen.scenario, screen.requestId)}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-warn px-3 py-2 text-[17px] font-bold text-white hover:bg-warn-dark"
                  >
                    <HeartHandshake className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Gửi lại báo khẩn cho {shortCompanion}</span>
                  </button>
                ) : showInviteFromVishing ? (
                  <button
                    type="button"
                    data-family-trigger
                    onClick={onOpenConnection}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-safe-soft px-3 py-2 text-[17px] font-bold text-safe-dark"
                  >
                    <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Mời người thân để nhận cứu viện</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => toggleSpeakText(cfg.elderMessage)}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-[17px] font-bold text-warn-dark hover:bg-warn-soft"
                >
                  {vishingListening ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
                  <span>{vishingListening ? 'Dừng đọc' : autoplayBlocked ? 'Bấm để nghe nhắc nhở' : 'Nghe lại lời dặn'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={goHome}
                className="mt-auto flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[18px] font-bold text-white hover:bg-safe-dark"
              >
                <PhoneOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Tôi đã cúp máy · Quay về an toàn</span>
              </button>
            </section>
          );
        })()
      ) : null}

      {screen.kind !== 'HOME' ? connectionPanel : null}
      {/* MÀN HÌNH LỖI KẾT NỐI NHẸ NHÀNG */}
      {screen.kind === 'ERROR' ? (
        <div className="flex flex-1 flex-col justify-center space-y-4 py-4">
          <div className="space-y-3 rounded-3xl bg-surface p-5">
            <div className="flex items-center gap-3">
              <FaceIDAssistant state="danger" size="sm" />
              <h2 className="text-[20px] font-bold text-foreground">
                Tạm thời chưa kiểm tra được
              </h2>
            </div>
            <p className="text-[18px] leading-relaxed text-muted">{screen.message}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (screen.inputType === 'URL') {
                void runUrlAnalysis(screen.target, undefined, screen.requestId, screen.contextText);
              } else {
                void runSearchAnalysis(screen.target, undefined, screen.requestId);
              }
            }}
            className="flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[19px] font-bold text-white transition-colors hover:bg-safe-dark"
          >
            <RefreshCw className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Thử lại ngay</span>
          </button>

          <button
            type="button"
            onClick={goHome}
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Quay về Chạm An Tâm</span>
          </button>
        </div>
      ) : null}
    </div>
  );

  // Chế độ Standalone tràn màn hình (`/elder`) dùng cho Mobile / Android `.apk`
  if (standalone) {
    return (
      <section
        aria-label={`Ứng dụng Chạm An Tâm của ${elderName}`}
        className="min-h-dvh w-full bg-background"
      >
        {screenContent}
      </section>
    );
  }

  // Chế độ khung điện thoại bên cột trái của Split-View Demo (`/`)
  return (
    <section
      aria-label={`Màn hình điện thoại của ${elderName}`}
      className="mx-auto flex w-full max-w-[400px] flex-col"
    >
      <div className="relative flex h-[768px] w-full flex-col overflow-hidden rounded-[36px] bg-background outline outline-[5px] outline-[#262422]">
        {/* Thanh trạng thái điện thoại gọn nhẹ */}
        <div
          aria-hidden="true"
          className="flex shrink-0 items-center justify-between px-6 pb-1.5 pt-2.5 text-[12px] font-semibold text-muted"
        >
          <span className="tabular-nums">09:41</span>
          <div className="h-3 w-16 rounded-full bg-border" />
          <div className="flex items-center gap-1.5">
            <Signal className="h-3.5 w-3.5" />
            <Wifi className="h-3.5 w-3.5" />
            <BatteryFull className="h-4 w-4 text-safe" />
          </div>
        </div>

        {screenContent}

        {/* Thanh điều hướng dưới cùng */}
        <div aria-hidden="true" className="flex shrink-0 items-center justify-center py-2">
          <div className="h-1 w-24 rounded-full bg-border" />
        </div>
      </div>
    </section>
  );
}

export default ElderPhoneView;
