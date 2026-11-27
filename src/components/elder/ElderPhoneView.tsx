'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BatteryFull,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  HeartHandshake,
  Landmark,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Newspaper,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldCheck,
  Signal,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { SUPABASE_TABLES, getSupabaseClient } from '@/lib/supabase';
import type {
  AIAnalysisResult,
  AlertRow,
  AlertStatus,
  AnalyzeSearchRequest,
  AnalyzeSearchResponse,
  AnalyzeUrlRequest,
  AnalyzeUrlResponse,
  CompanionHelpRequest,
  CompanionHelpResponse,
  InputType,
  ProtectionLevel,
  SearchResultItem,
} from '@/types';
import { FaceIDAssistant } from './FaceIDAssistant';
import {
  createVietnameseSpeechRecognition,
  type SpeechRecognitionController,
} from './speech';
import { useVietnameseTTS } from './useVietnameseTTS';

export interface ElderPhoneTrigger {
  id: number;
  inputType: InputType;
  inputValue: string;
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
}

type ScreenState =
  | { kind: 'HOME' }
  | {
      kind: 'SCANNING';
      scanId: number;
      inputType: InputType;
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
      kind: 'ERROR';
      inputType: InputType;
      target: string;
      message: string;
    };

const DEFAULT_DEVICE_ID = 'demo-elder-device-01';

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
function detectSmartInput(raw: string): { inputType: InputType; value: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { inputType: 'SEARCH', value: '' };
  }

  const embeddedHttp = trimmed.match(/https?:\/\/[^\s<>"]+[^\s<>".,;!?)]/i);
  if (embeddedHttp?.[0]) {
    return { inputType: 'URL', value: embeddedHttp[0] };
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
  if (embeddedDomain?.[0] && /\.(apk|exe|xyz|com|vn|net|gov)/i.test(embeddedDomain[0])) {
    return { inputType: 'URL', value: embeddedDomain[0].trim() };
  }

  return { inputType: 'SEARCH', value: trimmed };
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
  const [companionResolution, setCompanionResolution] = useState<AlertStatus | null>(null);

  const {
    isSpeaking,
    isLoading: isTtsLoading,
    activeText,
    autoplayBlocked,
    speak: speakText,
    stop: stopAllAudio,
    toggle: toggleSpeakText,
  } = useVietnameseTTS();

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const requestSeqRef = useRef(0);
  const autoOpenedScanIdRef = useRef<number | null>(null);
  const activeAlertIdRef = useRef<string | null>(null);
  const activeTargetValueRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionController | null>(null);
  const lastTriggerIdRef = useRef<number | null>(null);
  const onScanningChangeRef = useRef(onScanningChange);
  const protectionLevelRef = useRef(protectionLevel);

  const shortCompanion = formatCompanionShortName(companionName);

  useEffect(() => {
    onScanningChangeRef.current = onScanningChange;
  }, [onScanningChange]);

  useEffect(() => {
    protectionLevelRef.current = protectionLevel;
  }, [protectionLevel]);

  const guideSpeechText = `Chào bác! Cháu là Chạm Sạch. Mỗi khi nhận đường link lạ từ Zalo hay tin nhắn, bác chỉ cần bấm nút Dán và Kiểm tra ngay để cháu xem trước. Nếu an toàn cháu tự mở trang, nếu nguy hiểm cháu sẽ chặn lại và báo cho ${shortCompanion} hỗ trợ bác.`;

  const isGuideSpeaking =
    Boolean(activeText) &&
    activeText === guideSpeechText.replace(/\s+/g, ' ').trim() &&
    (isSpeaking || isTtsLoading);

  // Đồng bộ Realtime 2 chiều khi Người đồng hành bấm "Mở khóa" hoặc "Giữ chặn" trên bảng điều khiển
  useEffect(() => {
    let active = true;
    let supabaseClient: ReturnType<typeof getSupabaseClient> | null = null;
    let channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null = null;

    try {
      supabaseClient = getSupabaseClient();
      channel = supabaseClient
        .channel(`elder-alert-sync:${deviceId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: SUPABASE_TABLES.ALERTS,
            filter: `device_id=eq.${deviceId}`,
          },
          (payload) => {
            if (!active) return;
            const updated = payload.new as Partial<AlertRow> | null;
            if (!updated || !updated.status) return;

            const matchesId =
              Boolean(activeAlertIdRef.current) && updated.id === activeAlertIdRef.current;
            const matchesTarget =
              Boolean(activeTargetValueRef.current) &&
              updated.target_value === activeTargetValueRef.current;

            if (matchesId || matchesTarget) {
              setCompanionResolution(updated.status);
            }
          }
        )
        .subscribe();
    } catch {
      // Giữ hoạt động độc lập nếu không có kết nối Realtime
    }

    return () => {
      active = false;
      if (supabaseClient && channel) {
        void supabaseClient.removeChannel(channel);
      }
    };
  }, [deviceId]);

  const goHome = useCallback(() => {
    requestSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    activeAlertIdRef.current = null;
    activeTargetValueRef.current = null;
    recognitionRef.current?.stop();
    setIsListening(false);
    stopAllAudio();
    setHelpStatus('idle');
    setHelpErrorMessage(null);
    setShowBasicResults(false);
    setCompanionResolution(null);
    setHomeNotice(null);
    setScreen({ kind: 'HOME' });
    onScanningChangeRef.current?.(false);
  }, [stopAllAudio]);

  const runUrlAnalysis = useCallback(
    async (rawUrl: string, scenarioLabel?: string) => {
      const cleaned = rawUrl.trim();
      if (!cleaned) {
        setHomeNotice('Bác hãy dán đường link cần kiểm tra vào ô phía trên nhé.');
        return;
      }

      const seq = ++requestSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      activeAlertIdRef.current = null;
      activeTargetValueRef.current = cleaned;

      recognitionRef.current?.stop();
      setIsListening(false);
      stopAllAudio();
      setHomeNotice(null);
      setHelpStatus('idle');
      setHelpErrorMessage(null);
      setShowBasicResults(false);
      setCompanionResolution(null);
      setAssistantInput(cleaned);
      setScreen({
        kind: 'SCANNING',
        scanId: seq,
        inputType: 'URL',
        target: cleaned,
        scenarioLabel,
      });
      onScanningChangeRef.current?.(true);

      try {
        const payload: AnalyzeUrlRequest = {
          url: cleaned,
          device_id: deviceId,
          protection_level: protectionLevelRef.current,
        };

        const response = await fetch('/api/v1/analyze-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as AnalyzeUrlResponse;
        if (seq !== requestSeqRef.current) {
          return;
        }

        const targetDisplay = data.normalized_url || cleaned;
        activeAlertIdRef.current = data.alert_id || null;
        activeTargetValueRef.current = targetDisplay;

        setScreen({
          kind: 'URL_RESULT',
          scanId: seq,
          target: targetDisplay,
          data,
        });
        onScanningChangeRef.current?.(false);

        if (getEffectiveTier(data) === 'HIGH' && data.friendly_explanation_elder) {
          void speakText(data.friendly_explanation_elder);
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
          message:
            'Mạng tạm thời chưa ổn định nên chưa kiểm tra được đường link. Bác bấm thử lại giúp cháu nhé.',
        });
        onScanningChangeRef.current?.(false);
      }
    },
    [deviceId, speakText, stopAllAudio]
  );

  const runSearchAnalysis = useCallback(
    async (rawQuery: string, scenarioLabel?: string) => {
      const cleaned = rawQuery.trim();
      if (!cleaned) {
        setHomeNotice('Bác hãy gõ câu hỏi hoặc bấm nút Nói để tìm nhé.');
        return;
      }

      const seq = ++requestSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      activeAlertIdRef.current = null;
      activeTargetValueRef.current = cleaned;

      recognitionRef.current?.stop();
      setIsListening(false);
      stopAllAudio();
      setHomeNotice(null);
      setHelpStatus('idle');
      setHelpErrorMessage(null);
      setShowBasicResults(false);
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

      try {
        const payload: AnalyzeSearchRequest = {
          query: cleaned,
          device_id: deviceId,
          protection_level: protectionLevelRef.current,
        };

        const response = await fetch('/api/v1/analyze-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as AnalyzeSearchResponse;
        if (seq !== requestSeqRef.current) {
          return;
        }

        const effectiveQuery = data.query || cleaned;
        activeAlertIdRef.current = data.alert_id || null;
        activeTargetValueRef.current = effectiveQuery;

        setScreen({
          kind: 'SEARCH_RESULT',
          scanId: seq,
          target: effectiveQuery,
          data,
        });
        onScanningChangeRef.current?.(false);

        if (getEffectiveTier(data.analysis) === 'HIGH' && data.analysis.friendly_explanation_elder) {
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
          message:
            'Mạng tạm thời chưa ổn định nên chưa tìm kiếm được. Bác bấm thử lại giúp cháu nhé.',
        });
        onScanningChangeRef.current?.(false);
      }
    },
    [deviceId, speakText, stopAllAudio]
  );

  // Luồng Safe Gatekeeper: Nếu link AN TOÀN (LOW), tự động mở URL sau 1.2 giây
  useEffect(() => {
    if (screen.kind !== 'URL_RESULT') {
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

    const timer = window.setTimeout(() => {
      autoOpenedScanIdRef.current = activeScanId;
      const openedWindow = window.open(safeHref, '_blank', 'noopener,noreferrer');
      setRedirectNotice({
        scanId: activeScanId,
        status: openedWindow ? 'opened' : 'ready',
      });
    }, 1200);

    return () => {
      window.clearTimeout(timer);
    };
  }, [screen]);

  // Nhận trigger từ DemoScenarioBar hoặc từ Android Intent Filter (`?url=`)
  useEffect(() => {
    if (!externalTrigger || externalTrigger.id === lastTriggerIdRef.current) {
      return;
    }
    lastTriggerIdRef.current = externalTrigger.id;

    queueMicrotask(() => {
      if (externalTrigger.inputType === 'URL') {
        void runUrlAnalysis(externalTrigger.inputValue, externalTrigger.label);
      } else {
        void runSearchAnalysis(externalTrigger.inputValue, externalTrigger.label);
      }
    });
  }, [externalTrigger, runSearchAnalysis, runUrlAnalysis]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
    };
  }, []);

  const handleSmartSubmit = useCallback(
    (rawValue?: string) => {
      const candidate = (rawValue ?? assistantInput).trim();
      if (!candidate) {
        inputRef.current?.focus();
        setHomeNotice('Bác hãy dán đường link lạ hoặc gõ câu hỏi vào ô phía trên nhé.');
        return;
      }
      const detected = detectSmartInput(candidate);
      if (detected.inputType === 'URL') {
        void runUrlAnalysis(detected.value);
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

  const handleRequestCompanionHelp = useCallback(
    async (inputType: InputType, targetValue: string, analysis: AIAnalysisResult) => {
      if (helpStatus === 'sending' || helpStatus === 'sent') {
        return;
      }
      setHelpStatus('sending');
      setHelpErrorMessage(null);

      try {
        const payload: CompanionHelpRequest = {
          device_id: deviceId,
          target_value: targetValue,
          input_type: inputType,
          risk_score: analysis.risk_score,
          risk_level: analysis.risk_level,
          category: analysis.category,
          title:
            analysis.companion_alert_title ||
            `${elderName} nhờ xem giúp một nội dung có dấu hiệu rủi ro`,
          empathy_tip: analysis.companion_empathy_tip,
        };

        const response = await fetch('/api/v1/companion/request-help', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result = (await response.json()) as CompanionHelpResponse;
        if (!result.success) {
          throw new Error('Request help failed');
        }

        activeAlertIdRef.current = result.alert?.id || null;
        activeTargetValueRef.current = targetValue;
        setHelpStatus('sent');
      } catch (err) {
        console.error('[ElderPhoneView] request-help error:', err);
        setHelpStatus('error');
        setHelpErrorMessage('Chưa gửi được lời nhờ lúc này. Bác bấm thử lại giúp cháu nhé.');
      }
    },
    [deviceId, elderName, helpStatus]
  );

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

  /**
   * Màn hình Cảnh báo Rủi ro Trung bình — Tối giản, giữ nguyên Đồng thuận 2 tầng (bác chủ động nhờ con).
   */
  const renderMediumShield = (
    inputType: InputType,
    target: string,
    analysis: AIAnalysisResult,
    basicResults: SearchResultItem[]
  ) => {
    const explanation =
      analysis.friendly_explanation_elder ||
      'Nội dung này có dấu hiệu rủi ro tài chính và chưa được kiểm chứng rõ ràng. Chạm Sạch tạm dừng để bảo vệ bác.';

    const compactTarget = formatCompactTarget(inputType, target);
    const canShowBasicResults =
      inputType === 'SEARCH' && protectionLevel === 'BASIC' && basicResults.length > 0;
    const unlockedHref =
      inputType === 'URL' ? sanitizeExternalHref(target) : null;

    return (
      <div
        role="region"
        aria-live="polite"
        aria-label="Cảnh báo cần kiểm tra thêm"
        className="flex flex-1 flex-col justify-between gap-3 py-1"
      >
        <div className="space-y-3">
          {/* Đầu trang gọn: FaceIDAssistant + Tiêu đề + Tên miền */}
          <div className="flex items-center gap-3.5">
            <FaceIDAssistant
              state={isSpeaking ? 'speaking' : 'danger'}
              tone="danger"
              size="md"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-[23px] font-bold leading-tight tracking-[-0.02em] text-warn-dark">
                Cần kiểm tra trước khi xem
              </h2>
              <p className="mt-0.5 truncate text-[18px] font-semibold text-muted">
                {compactTarget}
              </p>
            </div>
          </div>

          {/* Giải thích ngắn dễ hiểu (hiển thị trọn câu, không cắt chữ) */}
          <div className="rounded-2xl bg-warn-soft px-4 py-3.5">
            <p className="text-[18px] font-medium leading-snug text-foreground">
              {explanation}
            </p>
          </div>

          {/* Nút nghe đọc giải thích */}
          <button
            type="button"
            onClick={() => toggleSpeakText(explanation)}
            className={`flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-[18px] font-bold transition-colors ${
              isSpeaking || isTtsLoading
                ? 'bg-warn-soft text-warn-dark'
                : 'bg-surface text-safe-dark hover:bg-safe-soft'
            }`}
          >
            {isTtsLoading ? (
              <>
                <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                <span>Đang tải giọng đọc...</span>
              </>
            ) : isSpeaking ? (
              <>
                <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Đang đọc • Bấm để dừng</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Nghe đọc lời giải thích</span>
              </>
            )}
          </button>

          {/* Trạng thái riêng tư & Phản hồi Realtime từ Người đồng hành */}
          {companionResolution === 'MARKED_SAFE' ? (
            <div className="rounded-2xl bg-safe-soft px-4 py-3 text-safe-dark">
              <p className="text-[18px] font-bold leading-snug">
                {shortCompanion} vừa kiểm tra và xác nhận an toàn cho bác!
              </p>
              {unlockedHref ? (
                <a
                  href={unlockedHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-safe px-4 py-2.5 text-[18px] font-bold text-white transition-colors hover:bg-safe-dark"
                >
                  <span>Mở trang ngay</span>
                  <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          ) : companionResolution === 'CONFIRMED_SCAM' ? (
            <div className="rounded-2xl bg-warn-soft px-4 py-3 text-warn-dark">
              <p className="text-[18px] font-bold leading-snug">
                {shortCompanion} xác nhận nội dung này lừa đảo — bác yên tâm quay về nhé.
              </p>
            </div>
          ) : helpStatus === 'sent' ? (
            <div className="rounded-2xl bg-safe-soft px-4 py-3 text-safe-dark">
              <p className="flex items-center gap-2 text-[18px] font-bold leading-snug">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Đã gửi nhờ {shortCompanion} xem giúp!</span>
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="flex items-center gap-2 px-1 text-[18px] leading-snug text-muted">
                <Lock className="h-5 w-5 shrink-0 text-safe" aria-hidden="true" />
                <span>Chạm Sạch chưa tự ý báo cho ai.</span>
              </p>

              <button
                type="button"
                disabled={helpStatus === 'sending'}
                onClick={() => void handleRequestCompanionHelp(inputType, target, analysis)}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-warn px-4 py-3 text-[19px] font-bold text-white transition-colors hover:bg-warn-dark disabled:cursor-wait disabled:opacity-75"
              >
                {helpStatus === 'sending' ? (
                  <>
                    <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                    <span>Đang gửi cho {shortCompanion}...</span>
                  </>
                ) : (
                  <>
                    <HeartHandshake className="h-6 w-6 shrink-0" aria-hidden="true" />
                    <span>Gửi nhờ {shortCompanion} xem giúp</span>
                  </>
                )}
              </button>

              {helpErrorMessage ? (
                <p className="px-1 text-[18px] font-semibold text-warn-dark">
                  {helpErrorMessage}
                </p>
              ) : null}
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={goHome}
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[19px] font-bold text-white transition-colors hover:bg-safe-dark"
          >
            <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>Quay về an toàn</span>
          </button>

          {canShowBasicResults ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowBasicResults((prev) => !prev)}
                className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-2.5 text-[18px] font-semibold text-warn-dark transition-colors hover:bg-warn-soft"
              >
                {showBasicResults ? (
                  <>
                    <EyeOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Ẩn danh sách kết quả</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Xem {basicResults.length} kết quả (Chế độ Cơ bản)</span>
                  </>
                )}
              </button>
              {showBasicResults ? renderSearchResultCards(basicResults) : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  /**
   * Màn hình Chặn Nguy hiểm Cao — GỌN TRONG 1 MÀN HÌNH DUY NHẤT (Zero Scroll trên 390x844px):
   * FaceIDAssistant (danger/speaking) + tên miền gọn + 2 câu giải thích + nút Nghe lại +
   * dòng xác nhận đã báo cho Người đồng hành + nút to Quay về an toàn.
   */
  const renderHighRiskShield = (
    inputType: InputType,
    target: string,
    analysis: AIAnalysisResult
  ) => {
    const explanation =
      analysis.friendly_explanation_elder ||
      'Trang này có dấu hiệu giả mạo lừa đảo và có thể gây mất tiền. Chạm Sạch đã chặn ngay để bảo vệ bác.';

    const compactTarget = formatCompactTarget(inputType, target);
    const unlockedHref =
      inputType === 'URL' ? sanitizeExternalHref(target) : null;

    return (
      <div
        role="alert"
        aria-live="assertive"
        className="flex flex-1 flex-col justify-between gap-2.5 py-0.5"
      >
        <div className="space-y-2.5">
          {/* 1. FaceIDAssistant (danger/speaking) + Tiêu đề + Tên miền gọn */}
          <div className="flex items-center gap-3.5">
            <FaceIDAssistant
              state={isSpeaking ? 'speaking' : 'danger'}
              tone="danger"
              size="md"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-[23px] font-bold leading-tight tracking-[-0.02em] text-warn-dark">
                Đã chặn trang nguy hiểm
              </h2>
              <p className="mt-0.5 truncate text-[18px] font-semibold text-muted">
                {compactTarget}
              </p>
            </div>
          </div>

          {/* 2. Hai câu giải thích ngắn dễ hiểu (Zero nested borders, không cắt chữ) */}
          <div className="rounded-2xl bg-warn-soft px-4 py-3">
            <p className="text-[18px] font-medium leading-snug text-foreground">
              {explanation}
            </p>
          </div>

          {/* 3. Nút "Nghe lại" (>= 54px) */}
          <button
            type="button"
            onClick={() => toggleSpeakText(explanation)}
            className={`flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-[18px] font-bold transition-colors ${
              isSpeaking || isTtsLoading
                ? 'bg-warn text-white'
                : 'bg-surface text-warn-dark hover:bg-warn-soft'
            }`}
          >
            {isTtsLoading ? (
              <>
                <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                <span>Đang tải giọng đọc...</span>
              </>
            ) : isSpeaking ? (
              <>
                <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Đang đọc • Bấm dừng</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {autoplayBlocked ? 'Bấm để nghe giải thích' : 'Nghe lại'}
                </span>
              </>
            )}
          </button>

          {/* 4. Dòng xác nhận đã báo cho Người đồng hành (cập nhật Realtime nếu con phản hồi) */}
          {companionResolution === 'MARKED_SAFE' ? (
            <div className="rounded-2xl bg-safe-soft px-3.5 py-2.5 text-safe-dark">
              <p className="text-[18px] font-bold leading-snug">
                {shortCompanion} vừa xác nhận an toàn và mở khóa cho bác.
              </p>
              {unlockedHref ? (
                <a
                  href={unlockedHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-safe px-4 py-2 text-[18px] font-bold text-white hover:bg-safe-dark"
                >
                  <span>Mở trang ngay</span>
                  <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          ) : (
            <div className="flex items-start gap-2.5 px-1 py-1 text-[18px] leading-snug text-muted">
              <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-warn-dark" aria-hidden="true" />
              <p>
                {companionResolution === 'CONFIRMED_SCAM'
                  ? `${shortCompanion} đã xác nhận đây là lừa đảo — bác yên tâm quay về nhé.`
                  : `Đã báo cho ${shortCompanion} gọi hỗ trợ bác ngay (giữ kín lịch sử riêng tư).`}
              </p>
            </div>
          )}
        </div>

        {/* 5. Nút to "Quay về an toàn" nằm gọn cuối màn hình */}
        <button
          type="button"
          onClick={goHome}
          className="flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3.5 text-[20px] font-bold text-white transition-colors hover:bg-safe-dark"
        >
          <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>Quay về an toàn</span>
        </button>
      </div>
    );
  };

  const screenContent = (
    <div
      className={
        standalone
          ? 'mx-auto flex min-h-dvh w-full max-w-md flex-col px-3.5 pb-6 pt-4'
          : 'relative flex flex-1 flex-col overflow-y-auto px-3.5 pb-4 pt-3'
      }
    >
      {/* MÀN HÌNH 1: TRANG CHỦ SAFE GATEKEEPER (Tối giản, chuẩn Mobile) */}
      {screen.kind === 'HOME' ? (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-4">
            {/* 1. HEADER: Logo CleanTap + Tên ứng dụng + "Lá chắn đang bật" + nút loa "Nghe hướng dẫn" */}
            <header className="space-y-1.5 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Image
                    src="/logo.png"
                    alt="Logo Chạm Sạch"
                    width={40}
                    height={40}
                    unoptimized
                    priority
                    className="h-10 w-10 shrink-0 rounded-xl object-contain"
                  />
                  <h1 className="text-[24px] font-bold leading-none tracking-[-0.02em] text-foreground">
                    Chạm Sạch
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() => toggleSpeakText(guideSpeechText)}
                  aria-label="Nghe hướng dẫn sử dụng"
                  className={`inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-[15px] font-semibold transition-colors ${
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
                <span>Lá chắn đang bật</span>
              </p>
            </header>

            {/* Thanh phản hồi cảm xúc nhẹ khi đang phát giọng hướng dẫn */}
            {isGuideSpeaking ? (
              <div
                role="status"
                className="flex items-center gap-3 rounded-2xl bg-safe-soft px-3.5 py-2.5 text-[18px] font-medium text-safe-dark"
              >
                <FaceIDAssistant state="speaking" tone="safe" size="sm" />
                <span>Chạm Sạch đang đọc hướng dẫn cho bác...</span>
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

            {/* 2. KHỐI TRUNG TÂM: 1 thanh nhập liệu duy nhất + "Dán & Kiểm tra ngay" + "Nói để tìm" */}
            <div className="space-y-3 rounded-3xl bg-surface p-4 shadow-[0_8px_24px_-12px_rgba(22,21,20,0.08)]">
              <label
                htmlFor="elder-smart-assistant"
                className="block text-[18px] font-bold leading-snug text-foreground"
              >
                Kiểm tra đường link hoặc hỏi nhanh
              </label>

              <div className="relative">
                <textarea
                  ref={inputRef}
                  id="elder-smart-assistant"
                  rows={2}
                  value={assistantInput}
                  onChange={(e) => setAssistantInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSmartSubmit();
                    }
                  }}
                  placeholder="Dán link lạ từ Zalo, SMS... hoặc hỏi nhanh"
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
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3 text-[19px] font-bold text-white transition-colors hover:bg-safe-dark active:scale-[0.99]"
              >
                {assistantInput.trim() ? (
                  (() => {
                    const detected = detectSmartInput(assistantInput);
                    const looksLikeMessage =
                      detected.inputType === 'SEARCH' &&
                      (assistantInput.trim().split(/\s+/).length >= 12 ||
                        /(otp|chuyển\s*khoản|công\s*an|khóa\s*tài\s*khoản|trúng\s*thưởng)/i.test(
                          assistantInput
                        ));
                    return (
                      <>
                        {detected.inputType === 'URL' || looksLikeMessage ? (
                          <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
                        ) : (
                          <Search className="h-6 w-6 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {detected.inputType === 'URL'
                            ? 'Kiểm tra đường link ngay'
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

              {/* Nút phụ nhẹ nhàng: "Nói để tìm" */}
              <button
                type="button"
                onClick={handleVoiceSearchToggle}
                className={`flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-4 py-2.5 text-[18px] font-semibold transition-colors ${
                  isListening
                    ? 'bg-warn text-white hover:bg-warn-dark'
                    : 'border border-safe/30 bg-safe-soft text-safe-dark hover:bg-[#cfeae0]'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Đang nghe bác nói... (Bấm dừng)</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Nói để tìm</span>
                  </>
                )}
              </button>
            </div>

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
                    onClick={() => void runUrlAnalysis(url, name)}
                    className="flex min-h-[86px] cursor-pointer flex-col justify-between rounded-2xl bg-surface p-3.5 text-left shadow-[0_4px_14px_-6px_rgba(22,21,20,0.07)] transition-transform hover:-translate-y-0.5 active:scale-[0.99]"
                  >
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${iconBgClass}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="mt-1.5 block text-[18px] font-bold leading-snug text-foreground">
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
              <p className="text-[21px] font-bold leading-snug text-foreground">
                {screen.inputType === 'URL'
                  ? 'Đang kiểm tra đường link...'
                  : 'Đang tìm thông tin sạch...'}
              </p>
              <p className="truncate text-[18px] font-semibold text-safe-dark">
                {formatCompactTarget(screen.inputType, screen.target)}
              </p>
              <p className="text-[18px] text-muted">
                Chạm Sạch đang xem kỹ cho bác, chờ một chút nhé.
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
          if (tier === 'HIGH') {
            return renderHighRiskShield('URL', screen.target, screen.data);
          }
          if (tier === 'MEDIUM') {
            return renderMediumShield('URL', screen.target, screen.data, []);
          }

          // LOW / AN TOÀN: FaceIDAssistant -> safe (tích xanh) + "Trang này an toàn, đang mở..." + tự mở sau 1.2s
          const safeHref = sanitizeExternalHref(screen.data.normalized_url || screen.target);
          const displayDomain = extractDisplayDomain(
            screen.data.normalized_url || screen.target
          );
          const redirectStatus =
            redirectNotice?.scanId === screen.scanId ? redirectNotice.status : 'counting';

          return (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-1 flex-col justify-between gap-4 py-2"
            >
              <div className="space-y-4 rounded-3xl bg-surface p-5 shadow-[0_12px_32px_-14px_rgba(22,21,20,0.09)]">
                <div className="flex items-center gap-3.5">
                  <FaceIDAssistant state="safe" size="md" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[23px] font-bold leading-snug tracking-[-0.02em] text-foreground">
                      {redirectStatus === 'opened'
                        ? 'Đã mở trang an toàn'
                        : 'Trang này an toàn, đang mở...'}
                    </h2>
                    <p className="mt-0.5 truncate text-[18px] font-semibold text-safe-dark">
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
                  {redirectStatus === 'ready'
                    ? 'Trình duyệt tạm giữ cửa sổ tự động — bác bấm nút xanh bên dưới để mở trang ngay nhé.'
                    : screen.data.friendly_explanation_elder ||
                      'Trang chính thống và an toàn. Bác yên tâm đọc tin tức bình thường nhé.'}
                </p>

                {safeHref ? (
                  <a
                    href={safeHref}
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
                <span>Quay về Chạm Sạch</span>
              </button>
            </div>
          );
        })()
      ) : null}

      {/* MÀN HÌNH 3B: KẾT QUẢ TÌM KIẾM SẠCH */}
      {screen.kind === 'SEARCH_RESULT' ? (
        (() => {
          const tier = getEffectiveTier(screen.data.analysis);
          if (tier === 'HIGH') {
            return renderHighRiskShield('SEARCH', screen.target, screen.data.analysis);
          }
          if (tier === 'MEDIUM') {
            return renderMediumShield(
              'SEARCH',
              screen.target,
              screen.data.analysis,
              screen.data.results ?? []
            );
          }

          return (
            <div className="space-y-3.5 py-1">
              <div className="flex items-center gap-3 rounded-2xl bg-safe-soft px-4 py-3.5">
                <FaceIDAssistant state="safe" size="sm" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[20px] font-bold leading-tight text-safe-dark">
                    Kết quả tìm kiếm sạch
                  </h2>
                  <p className="mt-0.5 truncate text-[18px] font-medium text-foreground">
                    “{screen.target}”
                  </p>
                </div>
              </div>

              {renderSearchResultCards(screen.data.results ?? [])}

              <button
                type="button"
                onClick={goHome}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-surface-muted"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Quay về Chạm Sạch</span>
              </button>
            </div>
          );
        })()
      ) : null}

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
                void runUrlAnalysis(screen.target);
              } else {
                void runSearchAnalysis(screen.target);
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
            <span>Quay về Chạm Sạch</span>
          </button>
        </div>
      ) : null}
    </div>
  );

  // Chế độ Standalone tràn màn hình (`/elder`) dùng cho Mobile / Android `.apk`
  if (standalone) {
    return (
      <section
        aria-label={`Ứng dụng Chạm Sạch của ${elderName}`}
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
