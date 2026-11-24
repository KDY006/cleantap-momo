'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BatteryFull,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  HeartHandshake,
  Landmark,
  Link2,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Newspaper,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Signal,
  UserCheck,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import type {
  AIAnalysisResult,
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
      inputType: InputType;
      target: string;
      scenarioLabel?: string;
    }
  | {
      kind: 'URL_RESULT';
      target: string;
      data: AnalyzeUrlResponse;
    }
  | {
      kind: 'SEARCH_RESULT';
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
    name: 'Báo VnExpress',
    subtitle: 'Tin tức chính thống',
    url: 'https://vnexpress.net',
    Icon: Newspaper,
  },
  {
    id: 'tuoitre',
    name: 'Báo Tuổi Trẻ',
    subtitle: 'Đọc báo mỗi ngày',
    url: 'https://tuoitre.vn',
    Icon: BookOpen,
  },
  {
    id: 'momo',
    name: 'Ví MoMo',
    subtitle: 'Thanh toán an toàn',
    url: 'https://momo.vn',
    Icon: Wallet,
  },
  {
    id: 'dichvucong',
    name: 'Dịch vụ công',
    subtitle: 'Cổng chính phủ',
    url: 'https://dichvucong.gov.vn',
    Icon: Landmark,
  },
] as const;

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
  return trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed;
}

function formatSourceBadge(source: AnalyzeUrlResponse['source'], latencyMs: number): string {
  const safeLatency = Math.max(1, Math.round(latencyMs));
  switch (source) {
    case 'WHITELIST':
      return safeLatency < 10 ? 'Whitelist <10ms' : `Whitelist • ${safeLatency}ms`;
    case 'CACHE':
      return `Xác thực nhanh • ${safeLatency}ms`;
    case 'GEMINI_AI':
      return `AI xác thực • ${safeLatency}ms`;
    case 'RULE_LAYER_1':
      return `Bảo vệ tức thì • ${safeLatency}ms`;
    default:
      return `Đã kiểm tra • ${safeLatency}ms`;
  }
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

function getCompanionInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : 'M';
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
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [screen, setScreen] = useState<ScreenState>({ kind: 'HOME' });

  const [searchInput, setSearchInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [homeNotice, setHomeNotice] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);

  const {
    isSpeaking,
    isLoading: isTtsLoading,
    speak: speakText,
    stop: stopAllAudio,
    toggle: toggleSpeakText,
  } = useVietnameseTTS();

  const [helpStatus, setHelpStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [helpErrorMessage, setHelpErrorMessage] = useState<string | null>(null);
  const [showBasicResults, setShowBasicResults] = useState(false);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionController | null>(null);
  const lastTriggerIdRef = useRef<number | null>(null);
  const onScanningChangeRef = useRef(onScanningChange);
  const protectionLevelRef = useRef(protectionLevel);

  useEffect(() => {
    onScanningChangeRef.current = onScanningChange;
  }, [onScanningChange]);

  useEffect(() => {
    protectionLevelRef.current = protectionLevel;
  }, [protectionLevel]);

  const onboardingGreetingText = `Xin chào bác! Cháu là Chạm Sạch, trợ lý giúp bác mở đường link và tìm kiếm thông tin an toàn mỗi ngày. Bác cứ yên tâm sử dụng, lịch sử xem tin của bác luôn được giữ riêng tư, và ${companionName} sẽ đồng hành hỗ trợ mỗi khi bác cần nhé.`;

  const goHome = useCallback(() => {
    requestSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    recognitionRef.current?.stop();
    setIsListening(false);
    stopAllAudio();
    setHelpStatus('idle');
    setHelpErrorMessage(null);
    setShowBasicResults(false);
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

      recognitionRef.current?.stop();
      setIsListening(false);
      stopAllAudio();
      setShowOnboarding(false);
      setHomeNotice(null);
      setHelpStatus('idle');
      setHelpErrorMessage(null);
      setShowBasicResults(false);
      setUrlInput(cleaned);
      setScreen({
        kind: 'SCANNING',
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
        setScreen({
          kind: 'URL_RESULT',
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
            'Kết nối mạng tạm thời chưa ổn định nên chưa kiểm tra được đường link. Bác bấm thử lại giúp cháu nhé.',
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
        setHomeNotice('Bác hãy nhập hoặc bấm nút Micro để nói từ khóa muốn tìm nhé.');
        return;
      }

      const seq = ++requestSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      recognitionRef.current?.stop();
      setIsListening(false);
      stopAllAudio();
      setShowOnboarding(false);
      setHomeNotice(null);
      setHelpStatus('idle');
      setHelpErrorMessage(null);
      setShowBasicResults(false);
      setSearchInput(cleaned);
      setScreen({
        kind: 'SCANNING',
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

        setScreen({
          kind: 'SEARCH_RESULT',
          target: data.query || cleaned,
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
            'Kết nối mạng tạm thời chưa ổn định nên chưa tìm kiếm được. Bác bấm thử lại giúp cháu nhé.',
        });
        onScanningChangeRef.current?.(false);
      }
    },
    [deviceId, speakText, stopAllAudio]
  );

  // Nhận trigger từ DemoScenarioBar hoặc từ Android Intent Filter (`?url=`)
  useEffect(() => {
    if (!externalTrigger || externalTrigger.id === lastTriggerIdRef.current) {
      return;
    }
    lastTriggerIdRef.current = externalTrigger.id;

    const timer = window.setTimeout(() => {
      if (externalTrigger.inputType === 'URL') {
        void runUrlAnalysis(externalTrigger.inputValue, externalTrigger.label);
      } else {
        void runSearchAnalysis(externalTrigger.inputValue, externalTrigger.label);
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [externalTrigger, runSearchAnalysis, runUrlAnalysis]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
    };
  }, []);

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
        setHomeNotice('Đang lắng nghe... Bác cứ nói từ khóa muốn tìm nhé.');
      },
      onResult: (transcript) => {
        setIsListening(false);
        setSearchInput(transcript);
        setHomeNotice(null);
        void runSearchAnalysis(transcript);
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
  }, [isListening, runSearchAnalysis, stopAllAudio]);

  const handlePasteUrl = useCallback(async () => {
    setHomeNotice(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setHomeNotice('Bác hãy chạm giữ vào ô nhập link rồi chọn "Dán" nhé.');
      return;
    }
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setHomeNotice('Bộ nhớ tạm chưa có đường link nào. Bác sao chép link rồi thử lại nhé.');
        return;
      }
      setUrlInput(text);
    } catch {
      setHomeNotice('Bác hãy chạm giữ vào ô nhập link rồi chọn "Dán" nhé.');
    }
  }, []);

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

        setHelpStatus('sent');
      } catch (err) {
        console.error('[ElderPhoneView] request-help error:', err);
        setHelpStatus('error');
        setHelpErrorMessage('Chưa gửi được yêu cầu lúc này. Bác bấm thử lại giúp cháu nhé.');
      }
    },
    [deviceId, elderName, helpStatus]
  );

  const handleOpenOnboardingReplay = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
    setShowOnboarding(true);
    void speakText(onboardingGreetingText);
  }, [onboardingGreetingText, speakText]);

  const handleConfirmOnboarding = useCallback(() => {
    stopAllAudio();
    setShowOnboarding(false);
  }, [stopAllAudio]);

  const renderSearchResultCards = (results: SearchResultItem[]) => {
    if (results.length === 0) {
      return (
        <div className="rounded-2xl bg-white p-5 text-center shadow-sm">
          <p className="text-[18px] leading-relaxed text-stone-600">
            Chưa tìm thấy kết quả phù hợp lúc này. Bác có thể thử lại với từ khóa ngắn gọn hơn nhé.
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
              className="w-full cursor-pointer rounded-2xl bg-white p-4 text-left shadow-sm transition-all hover:bg-[#F0FDFA] hover:shadow-md"
            >
              <div className="flex items-center gap-1.5 text-[14px] font-medium text-safe-dark">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{domainLabel}</span>
              </div>
              <h4 className="mt-1 text-[18px] font-bold leading-snug text-stone-900">
                {item.title}
              </h4>
              {item.snippet ? (
                <p className="mt-1 text-[16px] leading-relaxed text-stone-600 line-clamp-2">
                  {item.snippet}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>
    );
  };

  /**
   * Màn hình Cảnh báo Rủi ro Trung bình — Tối giản, gọn 1 màn hình, trao quyền bấm nhờ con.
   */
  const renderMediumShield = (
    inputType: InputType,
    target: string,
    analysis: AIAnalysisResult,
    basicResults: SearchResultItem[]
  ) => {
    const explanation =
      analysis.friendly_explanation_elder ||
      'Nội dung này có dấu hiệu rủi ro tài chính cao và chưa được kiểm chứng rõ ràng. Chạm Sạch đã tạm ẩn để bảo vệ bác.';

    const compactTarget = formatCompactTarget(inputType, target);
    const canShowBasicResults =
      inputType === 'SEARCH' && protectionLevel === 'BASIC' && basicResults.length > 0;

    return (
      <div className="space-y-3">
        {/* Header Cam dịu gọn gàng */}
        <div className="rounded-2xl bg-warn-soft/85 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warn text-white shadow-xs">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-warn-dark">
                Rủi ro trung bình • {analysis.risk_score}/100
              </p>
              <h2 className="text-[20px] font-bold leading-snug text-stone-900">
                Cần kiểm tra kỹ trước khi xem
              </h2>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-white/85 px-3 py-2 text-[15px] font-medium text-stone-700">
            {inputType === 'URL' ? (
              <Globe className="h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
            )}
            <span className="truncate">{compactTarget}</span>
          </div>
        </div>

        {/* Lời giải thích 2 câu + Nút nghe đọc */}
        <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
          <p className="text-[18px] font-medium leading-snug text-stone-900">
            {explanation}
          </p>

          <button
            type="button"
            onClick={() => toggleSpeakText(explanation)}
            className={`flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-[18px] font-semibold transition-colors ${
              isSpeaking || isTtsLoading
                ? 'bg-warn-soft text-warn-dark'
                : 'bg-[#F0FDFA] text-safe-dark hover:bg-safe-soft/80'
            }`}
          >
            {isTtsLoading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                <span>Đang tải giọng đọc...</span>
              </>
            ) : isSpeaking ? (
              <>
                <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Đang đọc • Bấm để tắt tiếng</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Nghe đọc lời giải thích</span>
              </>
            )}
          </button>
        </div>

        {/* Cam kết riêng tư gọn 1 dòng */}
        <div className="flex items-center gap-2.5 rounded-2xl bg-[#F0FDFA] px-3.5 py-2.5 text-[15px] text-stone-700">
          <Lock className="h-4 w-4 shrink-0 text-safe-dark" aria-hidden="true" />
          <p className="leading-snug">
            Chạm Sạch <strong className="text-stone-900">chưa tự ý báo cho ai</strong> — bác toàn quyền bấm nhờ bên dưới.
          </p>
        </div>

        {/* Nút chính: Gửi nhờ người đồng hành xem giúp */}
        {helpStatus === 'sent' ? (
          <div className="rounded-2xl bg-[#F0FDFA] p-4 text-safe-dark shadow-sm">
            <div className="flex items-center gap-2.5 text-[19px] font-bold">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>Đã gửi nhờ {companionName} xem giúp!</span>
            </div>
            <p className="mt-1 text-[16px] leading-snug text-stone-700">
              {companionName} đã nhận được lời nhờ và sẽ sớm gọi trao đổi cùng bác nhé.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              disabled={helpStatus === 'sending'}
              onClick={() => void handleRequestCompanionHelp(inputType, target, analysis)}
              className="flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-warn px-4 py-3 text-[19px] font-bold text-white shadow-sm transition-colors hover:bg-warn-dark disabled:cursor-wait disabled:opacity-75"
            >
              {helpStatus === 'sending' ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Đang gửi cho {companionName}...</span>
                </>
              ) : (
                <>
                  <HeartHandshake className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>Gửi nhờ {companionName} xem giúp</span>
                </>
              )}
            </button>

            {helpErrorMessage ? (
              <p className="rounded-xl bg-warn-soft px-3.5 py-2 text-[15px] font-medium text-warn-dark">
                {helpErrorMessage}
              </p>
            ) : null}
          </div>
        )}

        {/* Nút phụ: Quay về trang chủ */}
        <button
          type="button"
          onClick={goHome}
          className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[18px] font-bold text-stone-800 shadow-sm transition-colors hover:bg-stone-100"
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Quay về trang chủ</span>
        </button>

        {/* Chế độ Cơ bản (BASIC): cho phép mở xem kết quả bên dưới nếu muốn */}
        {canShowBasicResults ? (
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowBasicResults((prev) => !prev)}
              className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-warn-soft/60 px-4 py-2.5 text-[16px] font-semibold text-warn-dark transition-colors hover:bg-warn-soft"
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
    );
  };

  /**
   * Màn hình Chặn Nguy hiểm Cao — GỌN TRỌN TRONG 1 MÀN HÌNH KHÔNG CẦN CUỘN:
   * Icon khiên + tên miền gọn + 2 câu giải thích + nút Nghe lại + thông báo đã gọi con + nút Quay về an toàn.
   */
  const renderHighRiskShield = (
    inputType: InputType,
    target: string,
    analysis: AIAnalysisResult
  ) => {
    const explanation =
      analysis.friendly_explanation_elder ||
      'Nội dung này có dấu hiệu rủi ro tài chính cao và có thể gây hại cho tài khoản của bác. Chạm Sạch đã chặn hoàn toàn để bảo vệ bác.';

    const compactTarget = formatCompactTarget(inputType, target);

    return (
      <div className="flex min-h-full flex-col justify-between gap-3">
        <div className="space-y-3">
          {/* 1. Đầu trang Cam cảnh báo gọn gàng — chỉ hiện tên miền chính, không gạch ngang dài ngoằng */}
          <div className="rounded-2xl bg-warn p-4 text-white shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white">
                <ShieldBan className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-white/90">
                  Nguy hiểm cao • {analysis.risk_score}/100
                  {analysis.is_apk_or_malware ? ' • Tệp cài đặt lạ' : ''}
                </p>
                <h2 className="text-[20px] font-bold leading-snug">
                  Đã chặn lại để bảo vệ bác
                </h2>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-black/15 px-3 py-1.5 text-[15px] font-medium text-white/95">
              {inputType === 'URL' ? (
                <Globe className="h-4 w-4 shrink-0 text-white/85" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4 shrink-0 text-white/85" aria-hidden="true" />
              )}
              <span className="truncate">{compactTarget}</span>
            </div>
          </div>

          {/* 2. Hai câu giải thích ngắn + Nút Nghe lại (nền trắng sạch, đổ bóng nhẹ) */}
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <p className="text-[18px] font-medium leading-snug text-stone-900">
              {explanation}
            </p>

            <button
              type="button"
              onClick={() => toggleSpeakText(explanation)}
              className={`flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-[18px] font-semibold transition-colors ${
                isSpeaking || isTtsLoading
                  ? 'bg-warn-soft text-warn-dark'
                  : 'bg-[#F0FDFA] text-safe-dark hover:bg-safe-soft/80'
              }`}
            >
              {isTtsLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Đang tải giọng đọc cảnh báo...</span>
                </>
              ) : isSpeaking ? (
                <>
                  <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Đang đọc cảnh báo • Bấm tắt</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Nghe lại lời giải thích</span>
                </>
              )}
            </button>
          </div>

          {/* 3. Thông báo công khai đã báo cho con (gọn gàng, không viền dày) */}
          <div className="flex items-center gap-3 rounded-2xl bg-warn-soft/75 px-4 py-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warn text-white">
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[17px] font-bold leading-snug text-stone-900">
                CleanTap vừa báo cho {companionName} gọi hỗ trợ bác ngay
              </p>
              <p className="mt-0.5 text-[14px] leading-snug text-stone-600">
                Chỉ báo loại rủi ro, giữ kín lịch sử của bác.
              </p>
            </div>
          </div>
        </div>

        {/* 4. Nút chính to rõ nằm trọn cuối màn hình */}
        <button
          type="button"
          onClick={goHome}
          className="flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3.5 text-[19px] font-bold text-white shadow-sm transition-colors hover:bg-safe-dark"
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
          ? 'mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pb-8 pt-5'
          : 'relative flex-1 overflow-y-auto px-4 pb-5 pt-3.5'
      }
    >
      {/* Voice Onboarding Overlay (10s) — Màn hình chào lần đầu & xem lại */}
      {showOnboarding ? (
        <div className="flex min-h-full flex-col justify-between space-y-4 py-1">
          <div className="space-y-4">
            <div className="flex flex-col items-center pt-1 text-center">
              <div className="flex h-18 w-18 items-center justify-center rounded-3xl bg-safe text-white shadow-sm">
                <ShieldCheck className="h-10 w-10" aria-hidden="true" />
              </div>
              <h1 className="mt-3 text-[24px] font-bold leading-snug text-stone-900">
                Xin chào bác!
              </h1>
              <p className="mt-1.5 text-[18px] leading-relaxed text-stone-600">
                Chạm Sạch giúp bác mở đường link và tìm kiếm thông tin an toàn mỗi ngày.
              </p>
            </div>

            {/* Nút phát Voice Onboarding 10 giây */}
            <button
              type="button"
              onClick={() => toggleSpeakText(onboardingGreetingText)}
              className={`flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-[18px] font-bold shadow-sm transition-colors ${
                isSpeaking || isTtsLoading
                  ? 'bg-warn-soft text-warn-dark'
                  : 'bg-[#F0FDFA] text-safe-dark hover:bg-safe-soft/80'
              }`}
            >
              {isTtsLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Đang tải giọng đọc tiếng Việt...</span>
                </>
              ) : isSpeaking ? (
                <>
                  <VolumeX className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>Đang phát giọng đọc • Bấm tắt</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>Nghe giới thiệu bằng giọng nói (10s)</span>
                </>
              )}
            </button>

            {/* Thẻ Người đồng hành tin cậy (nền trắng sạch, không viền dày) */}
            <div className="rounded-3xl bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[24px] font-bold text-safe-dark">
                  {getCompanionInitial(companionName)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold text-safe-dark">
                    <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Người đồng hành tin cậy</span>
                  </div>
                  <p className="mt-0.5 truncate text-[20px] font-bold text-stone-900">
                    {companionName}
                  </p>
                </div>
              </div>
              <p className="mt-3 rounded-2xl bg-[#FAF9F6] px-3.5 py-2.5 text-[16px] leading-relaxed text-stone-600">
                Lịch sử đọc báo và tìm kiếm của bác luôn được giữ riêng tư. {companionName} chỉ hỗ
                trợ khi có cảnh báo nguy hiểm cao hoặc khi bác chủ động nhờ.
              </p>
            </div>
          </div>

          {/* Nút xác nhận lớn >= 56px */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleConfirmOnboarding}
              className="flex min-h-[60px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3.5 text-[19px] font-bold text-white shadow-sm transition-colors hover:bg-safe-dark"
            >
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>Đồng hành cùng {companionName}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* MÀN HÌNH 1: TRANG CHỦ MÁY BỐ/MẸ */}
          {screen.kind === 'HOME' ? (
            <div className="space-y-4">
              {/* Header tối giản */}
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 shadow-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-safe text-white">
                    <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-[19px] font-bold leading-tight text-stone-900">
                      Chạm Sạch
                    </h1>
                    <p className="text-[13px] font-medium text-safe-dark">
                      Bảo vệ {protectionLevel === 'STRICT' ? 'Nghiêm ngặt' : 'Cơ bản'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenOnboardingReplay}
                  title="Nghe lại hướng dẫn bằng giọng nói"
                  aria-label="Nghe lại hướng dẫn bằng giọng nói"
                  className="flex min-h-[48px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F0FDFA] px-3 py-2 text-[15px] font-semibold text-safe-dark transition-colors hover:bg-safe-soft"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                  <span>Hướng dẫn</span>
                </button>
              </div>

              {homeNotice ? (
                <div
                  role="status"
                  className="flex items-start justify-between gap-2 rounded-2xl bg-warn-soft/80 px-3.5 py-3 text-[16px] leading-snug text-stone-900"
                >
                  <span>{homeNotice}</span>
                  <button
                    type="button"
                    aria-label="Đóng thông báo"
                    onClick={() => setHomeNotice(null)}
                    className="cursor-pointer rounded-lg p-1 text-stone-600 hover:bg-white/60"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              ) : null}

              {/* Khối Tìm kiếm Sạch + Nút Micro giọng nói */}
              <div className="space-y-3 rounded-3xl bg-white p-4 shadow-sm">
                <label
                  htmlFor="elder-safe-search"
                  className="block text-[18px] font-bold text-stone-900"
                >
                  Tìm kiếm an toàn
                </label>

                <div className="relative">
                  <input
                    id="elder-safe-search"
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        void runSearchAnalysis(searchInput);
                      }
                    }}
                    placeholder="Bác muốn tìm gì hôm nay?"
                    className="min-h-[56px] w-full rounded-2xl bg-[#FAF9F6] pl-4 pr-11 text-[18px] text-stone-900 ring-1 ring-stone-200 placeholder:text-stone-400 focus:bg-white focus:ring-2 focus:ring-safe focus:outline-none"
                  />
                  {searchInput ? (
                    <button
                      type="button"
                      aria-label="Xóa từ khóa"
                      onClick={() => setSearchInput('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-xl p-2 text-stone-500 hover:bg-stone-200/50"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleVoiceSearchToggle}
                    className={`flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 py-3 text-[18px] font-bold text-white shadow-xs transition-colors ${
                      isListening
                        ? 'animate-pulse bg-warn hover:bg-warn-dark'
                        : 'bg-safe hover:bg-safe-dark'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span>Đang nghe</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span>Nói để tìm</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void runSearchAnalysis(searchInput)}
                    className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#F0FDFA] px-3 py-3 text-[18px] font-bold text-safe-dark transition-colors hover:bg-safe-soft"
                  >
                    <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Tìm kiếm</span>
                  </button>
                </div>
              </div>

              {/* Khối Kiểm tra đường link lạ */}
              <div className="space-y-3 rounded-3xl bg-white p-4 shadow-sm">
                <label
                  htmlFor="elder-check-link"
                  className="flex items-center gap-2 text-[18px] font-bold text-stone-900"
                >
                  <Link2 className="h-5 w-5 text-safe-dark" aria-hidden="true" />
                  <span>Kiểm tra đường link lạ</span>
                </label>

                <input
                  id="elder-check-link"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      void runUrlAnalysis(urlInput);
                    }
                  }}
                  placeholder="Dán link Zalo, SMS, Facebook..."
                  className="min-h-[56px] w-full rounded-2xl bg-[#FAF9F6] px-4 text-[18px] text-stone-900 ring-1 ring-stone-200 placeholder:text-stone-400 focus:bg-white focus:ring-2 focus:ring-safe focus:outline-none"
                />

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handlePasteUrl()}
                    className="flex min-h-[56px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#FAF9F6] px-4 py-3 text-[18px] font-semibold text-stone-800 transition-colors hover:bg-stone-200/60"
                  >
                    <ClipboardPaste className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Dán</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void runUrlAnalysis(urlInput)}
                    className="flex min-h-[56px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[18px] font-bold text-white shadow-xs transition-colors hover:bg-safe-dark"
                  >
                    <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Kiểm tra link</span>
                  </button>
                </div>
              </div>

              {/* 4 Lối tắt Vùng Xanh an toàn */}
              <div className="space-y-2.5">
                <h2 className="px-1 text-[18px] font-bold text-stone-900">
                  Vùng Xanh an toàn
                </h2>

                <div className="grid grid-cols-2 gap-2.5">
                  {SAFE_ZONE_SHORTCUTS.map(({ id, name, subtitle, url, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => void runUrlAnalysis(url, name)}
                      className="flex min-h-[92px] cursor-pointer flex-col justify-between rounded-2xl bg-white p-3.5 text-left shadow-sm transition-all hover:bg-[#F0FDFA] hover:shadow-md"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0FDFA] text-safe-dark">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="mt-2">
                        <p className="text-[17px] font-bold leading-tight text-stone-900">
                          {name}
                        </p>
                        <p className="mt-0.5 text-[13px] text-stone-500">{subtitle}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* MÀN HÌNH 2: TRẠNG THÁI QUÉT LINK / TỪ KHÓA */}
          {screen.kind === 'SCANNING' ? (
            <div className="flex min-h-[580px] flex-col items-center justify-center space-y-5 px-2 text-center">
              <div className="relative flex h-28 w-28 items-center justify-center">
                <div
                  className="absolute inset-0 animate-pulse rounded-full bg-[#CCFBF1]"
                  aria-hidden="true"
                />
                <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-safe text-white shadow-sm">
                  <ShieldCheck className="h-10 w-10" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-[21px] font-bold leading-snug text-stone-900">
                  {screen.inputType === 'URL'
                    ? 'CleanTap đang kiểm tra độ an toàn của trang web, bác chờ 1 giây nhé...'
                    : 'CleanTap đang kiểm tra an toàn cho từ khóa tìm kiếm, bác chờ 1 giây nhé...'}
                </h2>
              </div>

              <div className="w-full rounded-2xl bg-white px-4 py-3 text-[16px] font-medium text-stone-700 shadow-sm truncate">
                {formatCompactTarget(screen.inputType, screen.target)}
              </div>

              <div className="flex items-center gap-2 text-[15px] font-medium text-safe-dark">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Đang kiểm tra 3 lớp bảo vệ AI...</span>
              </div>
            </div>
          ) : null}

          {/* MÀN HÌNH 3A: KẾT QUẢ PHÂN TÍCH ĐƯỜNG LINK */}
          {screen.kind === 'URL_RESULT' ? (
            (() => {
              const tier = getEffectiveTier(screen.data);
              if (tier === 'HIGH') {
                return renderHighRiskShield('URL', screen.target, screen.data);
              }
              if (tier === 'MEDIUM') {
                return renderMediumShield('URL', screen.target, screen.data, []);
              }

              // LOW / AN TOÀN (ALLOW)
              const safeHref = sanitizeExternalHref(screen.data.normalized_url || screen.target);
              const displayDomain = extractDisplayDomain(
                screen.data.normalized_url || screen.target
              );
              const sourceBadge = formatSourceBadge(
                screen.data.source,
                screen.data.latency_ms
              );

              return (
                <div className="flex min-h-full flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="rounded-2xl bg-safe p-4 text-white shadow-sm">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                        <h2 className="text-[21px] font-bold leading-tight">
                          Trang web an toàn ✓
                        </h2>
                      </div>
                      <p className="mt-1.5 text-[14px] text-white/90">
                        {sourceBadge} • Điểm rủi ro {screen.data.risk_score}/100
                      </p>
                    </div>

                    <div className="space-y-4 rounded-3xl bg-white p-5 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F0FDFA] text-safe-dark">
                          <Lock className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[20px] font-bold text-stone-900">
                            {displayDomain}
                          </p>
                          <p className="text-[14px] text-stone-500">
                            Nguồn tin cậy đã xác thực
                          </p>
                        </div>
                      </div>

                      <p className="rounded-2xl bg-[#F0FDFA] p-4 text-[18px] leading-relaxed text-stone-800">
                        {screen.data.friendly_explanation_elder ||
                          'Trang web này đã được xác thực an toàn. Bác có thể yên tâm đọc tin tức và sử dụng.'}
                      </p>

                      <p className="text-[14px] text-stone-500">
                        Không lưu lịch sử xem tin • Không gửi thông báo sang máy con.
                      </p>

                      {safeHref ? (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3.5 text-[19px] font-bold text-white shadow-sm transition-colors hover:bg-safe-dark"
                        >
                          <span>Mở trang trong tab mới</span>
                          <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={goHome}
                    className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[18px] font-bold text-stone-800 shadow-sm transition-colors hover:bg-stone-100"
                  >
                    <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Quay về trang chủ</span>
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
                <div className="space-y-3.5">
                  <div className="rounded-2xl bg-safe p-4 text-white shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                      <h2 className="text-[20px] font-bold leading-tight">
                        Kết quả tìm kiếm sạch
                      </h2>
                    </div>
                    <p className="mt-1 text-[17px] font-medium text-white/95">
                      &ldquo;{screen.target}&rdquo;
                    </p>
                    <p className="mt-1 text-[13px] text-white/85">
                      Riêng tư • Không báo sang máy {companionName}
                    </p>
                  </div>

                  {renderSearchResultCards(screen.data.results ?? [])}

                  <button
                    type="button"
                    onClick={goHome}
                    className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[18px] font-bold text-stone-800 shadow-sm transition-colors hover:bg-stone-100"
                  >
                    <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Quay về trang chủ</span>
                  </button>
                </div>
              );
            })()
          ) : null}

          {/* MÀN HÌNH LỖI KẾT NỐI NHẸ NHÀNG */}
          {screen.kind === 'ERROR' ? (
            <div className="flex min-h-[540px] flex-col justify-center space-y-4">
              <div className="space-y-3 rounded-3xl bg-white p-5 text-center shadow-sm">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-warn text-white">
                  <ShieldAlert className="h-8 w-8" aria-hidden="true" />
                </div>
                <h2 className="text-[20px] font-bold text-stone-900">
                  Tạm thời chưa kiểm tra được
                </h2>
                <p className="text-[18px] leading-relaxed text-stone-600">
                  {screen.message}
                </p>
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
                className="flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[19px] font-bold text-white shadow-sm transition-colors hover:bg-safe-dark"
              >
                <RefreshCw className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Thử lại ngay</span>
              </button>

              <button
                type="button"
                onClick={goHome}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[18px] font-bold text-stone-800 shadow-sm transition-colors hover:bg-stone-100"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Quay về trang chủ</span>
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );

  // Chế độ Standalone tràn màn hình (`/elder`) dùng bọc Android `.apk`
  if (standalone) {
    return (
      <section
        aria-label={`Ứng dụng Chạm Sạch của ${elderName}`}
        className="min-h-dvh w-full bg-[#FAF9F6]"
      >
        {screenContent}
      </section>
    );
  }

  // Chế độ khung điện thoại trong Split-View Demo
  return (
    <section
      aria-label={`Màn hình điện thoại của ${elderName}`}
      className="mx-auto flex w-full max-w-[400px] flex-col"
    >
      <div className="relative flex h-[748px] w-full flex-col overflow-hidden rounded-[38px] border-[6px] border-[#292524] bg-[#FAF9F6] shadow-lg">
        {/* Thanh trạng thái điện thoại tinh giản */}
        <div className="flex shrink-0 items-center justify-between bg-white px-6 pb-2 pt-2.5 text-[12px] font-semibold text-stone-600">
          <span>09:41</span>
          <div className="h-3.5 w-18 rounded-full bg-stone-200/80" aria-hidden="true" />
          <div className="flex items-center gap-1.5">
            <Signal className="h-3.5 w-3.5" aria-hidden="true" />
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            <BatteryFull className="h-4 w-4 text-safe-dark" aria-hidden="true" />
          </div>
        </div>

        {screenContent}

        {/* Thanh điều hướng dưới cùng kiểu smartphone */}
        <div className="flex shrink-0 items-center justify-center bg-white/90 py-2">
          <div className="h-1 w-24 rounded-full bg-stone-300" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

export default ElderPhoneView;
