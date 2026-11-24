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
  speakVietnamese,
  stopSpeaking,
  type SpeechRecognitionController,
} from './speech';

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
    return rawUrl;
  }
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
      return `Lớp bảo vệ tức thì • ${safeLatency}ms`;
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
}: ElderPhoneViewProps) {
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [screen, setScreen] = useState<ScreenState>({ kind: 'HOME' });

  const [searchInput, setSearchInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [homeNotice, setHomeNotice] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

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

  const stopAllAudio = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback((text: string) => {
    if (!text.trim()) {
      return;
    }
    setIsSpeaking(true);
    const started = speakVietnamese(text, () => {
      setIsSpeaking(false);
    });
    if (!started) {
      setIsSpeaking(false);
    }
  }, []);

  const toggleSpeakText = useCallback(
    (text: string) => {
      if (isSpeaking) {
        stopAllAudio();
      } else {
        speakText(text);
      }
    },
    [isSpeaking, speakText, stopAllAudio]
  );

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
          speakText(data.friendly_explanation_elder);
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
          speakText(data.analysis.friendly_explanation_elder);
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

  // Nhận trigger từ DemoScenarioBar (7 kịch bản test nhanh cho BGK)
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

  // Dọn dẹp tài nguyên giọng nói & fetch khi unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
      stopSpeaking();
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
    speakText(onboardingGreetingText);
  }, [onboardingGreetingText, speakText]);

  const handleConfirmOnboarding = useCallback(() => {
    stopAllAudio();
    setShowOnboarding(false);
  }, [stopAllAudio]);

  const renderSearchResultCards = (results: SearchResultItem[]) => {
    if (results.length === 0) {
      return (
        <div className="rounded-2xl border border-border bg-surface p-5 text-center">
          <p className="text-[18px] leading-relaxed text-[#44403C]">
            Chưa tìm thấy kết quả phù hợp lúc này. Bác có thể thử lại với từ khóa ngắn gọn hơn nhé.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {results.map((item, idx) => {
          const domainLabel = item.displayLink || extractDisplayDomain(item.link);
          return (
            <button
              key={`${item.link}-${idx}`}
              type="button"
              onClick={() => void runUrlAnalysis(item.link)}
              className="w-full rounded-2xl border border-border bg-surface p-4 text-left shadow-xs transition-colors hover:border-safe hover:bg-[#F4FCFB] cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-[15px] font-medium text-safe-dark">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{domainLabel}</span>
              </div>
              <h4 className="mt-1 text-[19px] font-bold leading-snug text-foreground">
                {item.title}
              </h4>
              {item.snippet ? (
                <p className="mt-1.5 text-[18px] leading-relaxed text-[#44403C] line-clamp-3">
                  {item.snippet}
                </p>
              ) : null}
              <div className="mt-2.5 inline-flex items-center gap-1.5 text-[16px] font-semibold text-safe-dark">
                <span>Kiểm tra &amp; mở an toàn</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  const renderMediumShield = (
    inputType: InputType,
    target: string,
    analysis: AIAnalysisResult,
    basicResults: SearchResultItem[]
  ) => {
    const explanation =
      analysis.friendly_explanation_elder ||
      'Nội dung này có dấu hiệu rủi ro tài chính cao và chưa được kiểm chứng rõ ràng. Chạm Sạch đã tạm ẩn để bảo vệ bác.';

    const canShowBasicResults =
      inputType === 'SEARCH' && protectionLevel === 'BASIC' && basicResults.length > 0;

    return (
      <div className="space-y-4">
        {/* Tấm khiên Cam dịu */}
        <div className="rounded-2xl border-2 border-warn/45 bg-warn-soft p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-warn text-white shadow-xs">
              <ShieldAlert className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-block rounded-full bg-white px-3 py-0.5 text-[14px] font-bold text-warn-dark border border-warn/30">
                Rủi ro trung bình • {analysis.risk_score}/100
              </span>
              <h2 className="mt-1.5 text-[21px] font-bold leading-snug text-warn-dark">
                Cần kiểm tra kỹ trước khi xem
              </h2>
            </div>
          </div>

          <div className="mt-3.5 rounded-xl bg-white/85 px-3.5 py-2.5 text-[17px] text-[#44403C] break-words border border-warn/20">
            <span className="font-semibold text-foreground">
              {inputType === 'URL' ? 'Đường link: ' : 'Từ khóa bác tìm: '}
            </span>
            <span>{target}</span>
          </div>
        </div>

        {/* Giải thích 2 câu + Nút nghe đọc */}
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs space-y-3.5">
          <p className="text-[19px] font-medium leading-relaxed text-foreground">
            {explanation}
          </p>
          <p className="text-[18px] leading-relaxed text-[#57534E]">
            Nội dung có dấu hiệu rủi ro tài chính cao — Đã được tạm ẩn để bảo vệ bác.
          </p>

          <button
            type="button"
            onClick={() => toggleSpeakText(explanation)}
            className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-safe/40 bg-safe-soft/50 px-4 py-3 text-[18px] font-semibold text-safe-dark transition-colors hover:bg-safe-soft cursor-pointer"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>Đang đọc • Bấm để tắt tiếng</span>
              </>
            ) : (
              <>
                <Volume2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>Nghe đọc lời giải thích</span>
              </>
            )}
          </button>
        </div>

        {/* Cam kết trao quyền (Không báo lén) */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-safe/30 bg-[#F4FCFB] px-4 py-3 text-[18px] text-[#44403C]">
          <Lock className="mt-1 h-5 w-5 shrink-0 text-safe-dark" aria-hidden="true" />
          <p className="leading-relaxed">
            Chạm Sạch <strong className="text-foreground">chưa tự ý báo cho ai</strong>. Bác toàn
            quyền chọn gửi nhờ {companionName} xem giúp bên dưới.
          </p>
        </div>

        {/* Nút chính: Gửi nhờ người đồng hành xem giúp */}
        {helpStatus === 'sent' ? (
          <div className="rounded-2xl border-2 border-safe bg-safe-soft p-4 text-safe-dark">
            <div className="flex items-center gap-2.5 text-[20px] font-bold">
              <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
              <span>Đã gửi nhờ {companionName} xem giúp!</span>
            </div>
            <p className="mt-1.5 text-[17px] leading-relaxed text-foreground">
              {companionName} đã nhận được lời nhờ và sẽ sớm gọi trao đổi cùng bác nhé.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              disabled={helpStatus === 'sending'}
              onClick={() => void handleRequestCompanionHelp(inputType, target, analysis)}
              className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-warn px-4 py-3.5 text-[19px] font-bold text-white shadow-sm transition-colors hover:bg-warn-dark cursor-pointer disabled:opacity-75 disabled:cursor-wait"
            >
              {helpStatus === 'sending' ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin shrink-0" aria-hidden="true" />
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
              <p className="rounded-xl bg-warn-soft px-3.5 py-2 text-[16px] font-medium text-warn-dark">
                {helpErrorMessage}
              </p>
            ) : null}
          </div>
        )}

        {/* Nút phụ: Quay về trang chủ */}
        <button
          type="button"
          onClick={goHome}
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-border bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-background cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Quay về trang chủ</span>
        </button>

        {/* Chế độ Cơ bản (BASIC): cho phép xem kết quả bên dưới nếu muốn (STRICT ẩn hoàn toàn) */}
        {canShowBasicResults ? (
          <div className="space-y-3 border-t border-border pt-4">
            <div className="rounded-2xl border border-warn/30 bg-warn-soft/50 p-3.5 text-[17px] leading-relaxed text-[#44403C]">
              Chế độ <strong>Cơ bản</strong> đang bật: nếu vẫn muốn tham khảo, bác có thể mở xem các
              kết quả bên dưới nhưng hãy thật cẩn trọng với lời quảng cáo quá mức nhé.
            </div>
            <button
              type="button"
              onClick={() => setShowBasicResults((prev) => !prev)}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-warn/40 bg-surface px-4 py-3 text-[18px] font-semibold text-warn-dark transition-colors hover:bg-warn-soft/40 cursor-pointer"
            >
              {showBasicResults ? (
                <>
                  <EyeOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Ẩn danh sách kết quả</span>
                </>
              ) : (
                <>
                  <Eye className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Xem {basicResults.length} kết quả bên dưới</span>
                </>
              )}
            </button>
            {showBasicResults ? renderSearchResultCards(basicResults) : null}
          </div>
        ) : null}
      </div>
    );
  };

  const renderHighRiskShield = (
    inputType: InputType,
    target: string,
    analysis: AIAnalysisResult
  ) => {
    const explanation =
      analysis.friendly_explanation_elder ||
      'Nội dung này có dấu hiệu rủi ro tài chính cao và có thể gây hại cho tài khoản của bác. Chạm Sạch đã chặn hoàn toàn để bảo vệ bác.';

    return (
      <div className="space-y-4">
        {/* Tấm khiên Cam đậm — Không dùng đỏ chói */}
        <div className="rounded-2xl bg-warn p-5 text-white shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white">
              <ShieldBan className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/20 px-3 py-0.5 text-[14px] font-bold text-white">
                  Nguy hiểm cao • {analysis.risk_score}/100
                </span>
                {analysis.is_apk_or_malware ? (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[13px] font-bold text-warn-dark">
                    Chặn tệp lạ (.apk)
                  </span>
                ) : null}
              </div>
              <h2 className="mt-1.5 text-[22px] font-bold leading-snug">
                Đã chặn lại để bảo vệ bác
              </h2>
            </div>
          </div>

          <div className="mt-3.5 rounded-xl bg-black/15 px-3.5 py-2.5 text-[16px] text-white/95 break-all">
            <span className="font-semibold">
              {inputType === 'URL' ? 'Trang đã khóa: ' : 'Từ khóa rủi ro cao: '}
            </span>
            <span className="line-through opacity-90">{target}</span>
          </div>
        </div>

        {/* Lời giải thích ngắn gọn + Tự phát âm thanh */}
        <div className="rounded-2xl border-2 border-warn/35 bg-surface p-4 shadow-xs space-y-3.5">
          <p className="text-[19px] font-semibold leading-relaxed text-foreground">
            {explanation}
          </p>

          <button
            type="button"
            onClick={() => toggleSpeakText(explanation)}
            className={`flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-3 text-[18px] font-bold transition-colors cursor-pointer ${
              isSpeaking
                ? 'border-warn bg-warn-soft text-warn-dark'
                : 'border-safe bg-safe-soft/60 text-safe-dark hover:bg-safe-soft'
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>Đang đọc cảnh báo • Bấm để tắt tiếng</span>
              </>
            ) : (
              <>
                <Volume2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>Nghe lại lời giải thích</span>
              </>
            )}
          </button>
        </div>

        {/* Thông báo công khai minh bạch — Privacy & Dignity by Design */}
        <div className="rounded-2xl border-2 border-warn/45 bg-warn-soft p-4 space-y-2">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-warn text-white">
              <PhoneCall className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[19px] font-bold leading-snug text-foreground">
                CleanTap vừa báo cho {companionName} gọi điện hỗ trợ bác ngay
              </p>
              <p className="mt-1 text-[18px] leading-relaxed text-[#44403C]">
                Chỉ báo loại rủi ro, không chia sẻ lịch sử riêng tư của bác.
              </p>
            </div>
          </div>
        </div>

        {/* Nút chính duy nhất: Quay về an toàn */}
        <button
          type="button"
          onClick={goHome}
          className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3.5 text-[20px] font-bold text-white shadow-sm transition-colors hover:bg-safe-dark cursor-pointer"
        >
          <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>Quay về an toàn</span>
        </button>
      </div>
    );
  };

  return (
    <section
      aria-label={`Màn hình điện thoại của ${elderName}`}
      className="mx-auto flex w-full max-w-[400px] flex-col"
    >
      {/* Nhãn vai trò phía trên khung máy */}
      <div className="mb-2.5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-safe" />
          <span className="text-[16px] font-bold text-foreground">
            Máy của {elderName} (Chạm Sạch)
          </span>
        </div>
        <span className="rounded-full bg-safe-soft px-2.5 py-0.5 text-[13px] font-semibold text-safe-dark">
          Chữ to • Dễ chạm
        </span>
      </div>

      {/* Khung điện thoại thực tế */}
      <div className="relative flex min-h-[730px] max-h-[820px] w-full flex-col overflow-hidden rounded-[38px] border-[7px] border-[#292524] bg-background shadow-xl">
        {/* Thanh trạng thái điện thoại (Status bar nền sáng) */}
        <div className="flex shrink-0 items-center justify-between bg-surface px-6 pb-2 pt-3 text-[13px] font-semibold text-[#44403C] border-b border-border/60">
          <span>09:41</span>
          <div className="h-4 w-20 rounded-full bg-[#292524]/10" aria-hidden="true" />
          <div className="flex items-center gap-1.5">
            <Signal className="h-3.5 w-3.5" aria-hidden="true" />
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            <BatteryFull className="h-4 w-4 text-safe-dark" aria-hidden="true" />
          </div>
        </div>

        {/* Nội dung màn hình chính có thanh cuộn mượt */}
        <div className="relative flex-1 overflow-y-auto px-4 pb-6 pt-4">
          {/* Voice Onboarding Overlay (10s) — Màn hình chào lần đầu & có thể xem lại */}
          {showOnboarding ? (
            <div className="flex min-h-full flex-col justify-between space-y-5 py-1">
              <div className="space-y-4">
                <div className="flex flex-col items-center text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-safe text-white shadow-md">
                    <ShieldCheck className="h-11 w-11" aria-hidden="true" />
                  </div>
                  <span className="mt-3 rounded-full bg-safe-soft px-3.5 py-1 text-[14px] font-bold text-safe-dark">
                    Chào mừng đến với Chạm Sạch
                  </span>
                  <h1 className="mt-2 text-[24px] font-bold leading-snug text-foreground">
                    Xin chào bác!
                  </h1>
                  <p className="mt-1.5 text-[18px] leading-relaxed text-[#44403C]">
                    Chạm Sạch là lá chắn giúp bác mở đường link và tìm kiếm thông tin an toàn,
                    không lo trang web giả mạo.
                  </p>
                </div>

                {/* Nút phát Voice Onboarding 10 giây */}
                <button
                  type="button"
                  onClick={() => toggleSpeakText(onboardingGreetingText)}
                  className={`flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-3 text-[18px] font-bold transition-colors cursor-pointer ${
                    isSpeaking
                      ? 'border-warn bg-warn-soft text-warn-dark'
                      : 'border-safe bg-safe-soft/70 text-safe-dark hover:bg-safe-soft'
                  }`}
                >
                  {isSpeaking ? (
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

                {/* Thẻ Người đồng hành tin cậy */}
                <div className="rounded-3xl border-2 border-safe/30 bg-surface p-4 shadow-xs">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-safe-soft text-[26px] font-bold text-safe-dark">
                      {getCompanionInitial(companionName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[14px] font-bold text-safe-dark">
                        <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Người đồng hành tin cậy</span>
                      </div>
                      <p className="mt-0.5 text-[20px] font-bold text-foreground truncate">
                        {companionName}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 rounded-xl bg-background px-3.5 py-2.5 text-[18px] leading-relaxed text-[#44403C]">
                    Lịch sử đọc báo và tìm kiếm của bác luôn được giữ riêng tư. {companionName} chỉ
                    hỗ trợ khi có cảnh báo nguy hiểm cao hoặc khi bác chủ động nhờ giúp.
                  </p>
                </div>
              </div>

              {/* Nút xác nhận lớn >= 56px */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleConfirmOnboarding}
                  className="flex min-h-[62px] w-full items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3.5 text-[19px] font-bold text-white shadow-sm transition-colors hover:bg-safe-dark cursor-pointer"
                >
                  <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>Xác nhận đồng hành cùng {companionName}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* MÀN HÌNH 1: TRANG CHỦ MÁY BỐ/MẸ */}
              {screen.kind === 'HOME' ? (
                <div className="space-y-4">
                  {/* Header ứng dụng + Huy hiệu bảo vệ + Nghe lại Onboarding */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-3.5 shadow-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-safe text-white">
                        <ShieldCheck className="h-7 w-7" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h1 className="text-[20px] font-bold leading-tight text-foreground">
                          Chạm Sạch
                        </h1>
                        <span className="mt-0.5 inline-block rounded-full bg-safe-soft px-2.5 py-0.5 text-[13px] font-bold text-safe-dark">
                          Đang bảo vệ: {protectionLevel === 'STRICT' ? 'Nghiêm ngặt' : 'Cơ bản'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenOnboardingReplay}
                      title="Nghe lại hướng dẫn bằng giọng nói"
                      aria-label="Nghe lại hướng dẫn bằng giọng nói"
                      className="flex min-h-[56px] shrink-0 items-center gap-1.5 rounded-2xl border border-safe/35 bg-safe-soft/50 px-3 py-2 text-[16px] font-bold text-safe-dark transition-colors hover:bg-safe-soft cursor-pointer"
                    >
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                      <span>Hướng dẫn</span>
                    </button>
                  </div>

                  {/* Thông báo phản hồi giọng nói / nhập liệu (nếu có) */}
                  {homeNotice ? (
                    <div
                      role="status"
                      className="flex items-start justify-between gap-2 rounded-2xl border border-warn/35 bg-warn-soft/75 px-3.5 py-3 text-[17px] leading-snug text-foreground"
                    >
                      <span>{homeNotice}</span>
                      <button
                        type="button"
                        aria-label="Đóng thông báo"
                        onClick={() => setHomeNotice(null)}
                        className="rounded-lg p-1 text-[#57534E] hover:bg-white/60 cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  ) : null}

                  {/* Khối Tìm kiếm Sạch + Nút Micro giọng nói nổi bật */}
                  <div className="rounded-3xl border border-border bg-surface p-4 shadow-xs space-y-3">
                    <label
                      htmlFor="elder-safe-search"
                      className="block text-[19px] font-bold text-foreground"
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
                        className="min-h-[56px] w-full rounded-2xl border-2 border-border bg-background pl-4 pr-11 text-[18px] text-foreground placeholder:text-[#78716C] focus:border-safe focus:bg-surface focus:outline-none"
                      />
                      {searchInput ? (
                        <button
                          type="button"
                          aria-label="Xóa từ khóa"
                          onClick={() => setSearchInput('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xl p-2 text-[#57534E] hover:bg-border/50 cursor-pointer"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={handleVoiceSearchToggle}
                        className={`flex min-h-[58px] items-center justify-center gap-2 rounded-2xl px-3.5 py-3 text-[18px] font-bold text-white shadow-xs transition-colors cursor-pointer ${
                          isListening
                            ? 'bg-warn hover:bg-warn-dark animate-pulse'
                            : 'bg-safe hover:bg-safe-dark'
                        }`}
                      >
                        {isListening ? (
                          <>
                            <MicOff className="h-6 w-6 shrink-0" aria-hidden="true" />
                            <span>Đang nghe...</span>
                          </>
                        ) : (
                          <>
                            <Mic className="h-6 w-6 shrink-0" aria-hidden="true" />
                            <span>Nói để tìm</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void runSearchAnalysis(searchInput)}
                        className="flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-2 border-safe bg-safe-soft/55 px-3.5 py-3 text-[18px] font-bold text-safe-dark transition-colors hover:bg-safe-soft cursor-pointer"
                      >
                        <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span>Tìm kiếm</span>
                      </button>
                    </div>
                  </div>

                  {/* Khối Kiểm tra đường link lạ */}
                  <div className="rounded-3xl border border-border bg-surface p-4 shadow-xs space-y-3">
                    <div>
                      <label
                        htmlFor="elder-check-link"
                        className="flex items-center gap-2 text-[19px] font-bold text-foreground"
                      >
                        <Link2 className="h-5 w-5 text-safe-dark" aria-hidden="true" />
                        <span>Kiểm tra đường link lạ</span>
                      </label>
                      <p className="mt-0.5 text-[16px] text-[#57534E]">
                        Dán link từ Zalo, SMS, Facebook để kiểm tra trước khi mở.
                      </p>
                    </div>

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
                      placeholder="https://..."
                      className="min-h-[56px] w-full rounded-2xl border-2 border-border bg-background px-4 text-[18px] text-foreground placeholder:text-[#78716C] focus:border-safe focus:bg-surface focus:outline-none"
                    />

                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handlePasteUrl()}
                        className="flex min-h-[56px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border-2 border-border bg-background px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-border/35 cursor-pointer"
                      >
                        <ClipboardPaste className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span>Dán</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void runUrlAnalysis(urlInput)}
                        className="flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[18px] font-bold text-white shadow-xs transition-colors hover:bg-safe-dark cursor-pointer"
                      >
                        <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span>Kiểm tra link</span>
                      </button>
                    </div>
                  </div>

                  {/* 4 Lối tắt Vùng Xanh (Safe Zone) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-[19px] font-bold text-foreground">
                        Vùng Xanh an toàn
                      </h2>
                      <span className="rounded-full bg-safe-soft px-2.5 py-0.5 text-[13px] font-bold text-safe-dark">
                        Đã xác thực
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {SAFE_ZONE_SHORTCUTS.map(({ id, name, subtitle, url, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => void runUrlAnalysis(url, name)}
                          className="flex min-h-[96px] flex-col justify-between rounded-2xl border-2 border-safe/25 bg-surface p-3.5 text-left shadow-xs transition-colors hover:border-safe hover:bg-[#F4FCFB] cursor-pointer"
                        >
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-safe-soft text-safe-dark">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div className="mt-2">
                            <p className="text-[18px] font-bold leading-tight text-foreground">
                              {name}
                            </p>
                            <p className="mt-0.5 text-[14px] text-[#57534E]">{subtitle}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Thanh trấn an Người đồng hành tin cậy */}
                  <div className="rounded-2xl border border-safe/25 bg-[#F4FCFB] p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-safe-soft text-safe-dark">
                        <HeartHandshake className="h-6 w-6" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[16px] font-bold text-foreground truncate">
                          Đồng hành cùng {companionName}
                        </p>
                        <p className="text-[14px] leading-snug text-[#57534E]">
                          Riêng tư được bảo vệ — không lưu lịch sử xem tin của bác.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* MÀN HÌNH 2: TRẠNG THÁI QUÉT LINK / TỪ KHÓA */}
              {screen.kind === 'SCANNING' ? (
                <div className="flex min-h-[600px] flex-col items-center justify-center space-y-6 px-2 text-center">
                  <div className="relative flex h-32 w-32 items-center justify-center">
                    <div
                      className="absolute inset-0 rounded-full bg-safe-soft animate-pulse"
                      aria-hidden="true"
                    />
                    <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-safe text-white shadow-md">
                      <ShieldCheck className="h-12 w-12" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {screen.scenarioLabel ? (
                      <span className="inline-block rounded-full bg-safe-soft px-3.5 py-1 text-[14px] font-bold text-safe-dark">
                        {screen.scenarioLabel}
                      </span>
                    ) : null}
                    <h2 className="text-[22px] font-bold leading-snug text-foreground">
                      {screen.inputType === 'URL'
                        ? 'CleanTap đang kiểm tra độ an toàn của trang web, bác chờ 1 giây nhé...'
                        : 'CleanTap đang kiểm tra an toàn cho từ khóa tìm kiếm, bác chờ 1 giây nhé...'}
                    </h2>
                  </div>

                  <div className="w-full rounded-2xl border border-border bg-surface px-4 py-3.5 text-[17px] text-[#44403C] break-words shadow-xs">
                    {screen.target}
                  </div>

                  <div className="flex items-center gap-2 text-[16px] font-medium text-safe-dark">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Đang kiểm tra 3 lớp bảo vệ AI tiếng Việt...</span>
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
                    <div className="space-y-4">
                      {/* Thanh trạng thái Xanh An Toàn */}
                      <div className="rounded-2xl bg-safe p-4 text-white shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                            <h2 className="text-[21px] font-bold leading-tight">
                              Trang web an toàn ✓
                            </h2>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[14px]">
                          <span className="rounded-full bg-white/20 px-3 py-0.5 font-semibold">
                            {sourceBadge}
                          </span>
                          <span className="rounded-full bg-white/15 px-3 py-0.5 font-medium">
                            Điểm rủi ro: {screen.data.risk_score}/100
                          </span>
                        </div>
                      </div>

                      {/* Thẻ xem trước trang web an toàn */}
                      <div className="rounded-3xl border-2 border-safe/30 bg-surface p-5 shadow-xs space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-safe-soft text-safe-dark">
                            <Lock className="h-6 w-6" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[20px] font-bold text-foreground truncate">
                              {displayDomain}
                            </p>
                            <p className="text-[15px] text-[#57534E] truncate">
                              {screen.data.normalized_url || screen.target}
                            </p>
                          </div>
                        </div>

                        <p className="rounded-2xl bg-[#F4FCFB] p-4 text-[18px] leading-relaxed text-foreground">
                          {screen.data.friendly_explanation_elder ||
                            'Trang web này đã được xác thực an toàn. Bác có thể yên tâm đọc tin tức và sử dụng.'}
                        </p>

                        <div className="flex items-center gap-2 text-[15px] text-[#57534E]">
                          <ShieldCheck
                            className="h-5 w-5 shrink-0 text-safe-dark"
                            aria-hidden="true"
                          />
                          <span>
                            Không lưu lịch sử xem tin • Không gửi thông báo sang máy con.
                          </span>
                        </div>

                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-safe px-4 py-3.5 text-[19px] font-bold text-white shadow-xs transition-colors hover:bg-safe-dark"
                          >
                            <span>Mở trang trong tab mới</span>
                            <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={goHome}
                        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-border bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-background cursor-pointer"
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

                  // LOW / TÌM KIẾM SẠCH
                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-safe p-4 text-white shadow-xs">
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                          <h2 className="text-[21px] font-bold leading-tight">
                            Kết quả tìm kiếm sạch
                          </h2>
                        </div>
                        <p className="mt-1.5 text-[18px] font-medium text-white/95">
                          &ldquo;{screen.target}&rdquo;
                        </p>
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-[14px] font-medium">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Riêng tư • Không báo sang máy {companionName}</span>
                        </div>
                      </div>

                      {screen.data.analysis.friendly_explanation_elder ? (
                        <p className="rounded-2xl border border-safe/25 bg-[#F4FCFB] px-4 py-3 text-[18px] leading-relaxed text-foreground">
                          {screen.data.analysis.friendly_explanation_elder}
                        </p>
                      ) : null}

                      {renderSearchResultCards(screen.data.results ?? [])}

                      <button
                        type="button"
                        onClick={goHome}
                        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-border bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-background cursor-pointer"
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
                <div className="flex min-h-[560px] flex-col justify-center space-y-5">
                  <div className="rounded-3xl border-2 border-warn/35 bg-warn-soft/60 p-5 text-center space-y-3">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-warn text-white">
                      <ShieldAlert className="h-9 w-9" aria-hidden="true" />
                    </div>
                    <h2 className="text-[21px] font-bold text-foreground">
                      Tạm thời chưa kiểm tra được
                    </h2>
                    <p className="text-[18px] leading-relaxed text-[#44403C]">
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
                    className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-safe px-4 py-3 text-[19px] font-bold text-white shadow-xs transition-colors hover:bg-safe-dark cursor-pointer"
                  >
                    <RefreshCw className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Thử lại ngay</span>
                  </button>

                  <button
                    type="button"
                    onClick={goHome}
                    className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-border bg-surface px-4 py-3 text-[18px] font-bold text-foreground transition-colors hover:bg-background cursor-pointer"
                  >
                    <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Quay về trang chủ</span>
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Thanh điều hướng dưới cùng kiểu smartphone */}
        <div className="flex shrink-0 items-center justify-center bg-surface py-2.5 border-t border-border/60">
          <div className="h-1.5 w-28 rounded-full bg-[#292524]/20" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

export default ElderPhoneView;
