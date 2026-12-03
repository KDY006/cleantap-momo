'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { VISHING_SCENARIO_CONFIG } from '@/lib/vishing';

const MAX_CLIENT_AUDIO_CACHE = 30;
const clientAudioUrlCache = new Map<string, string>();
const SILENT_UNLOCK_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudioElement: HTMLAudioElement | null = null;
let sharedAudioActive = false;

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  if (!sharedAudioElement) {
    sharedAudioElement = new Audio();
    sharedAudioElement.preload = 'auto';
  }
  return sharedAudioElement;
}

/**
 * Mở khóa phần tử Audio dùng chung ngay trong sự kiện chạm/click của người dùng
 * để trình duyệt (Edge/Chrome/Android WebView) không chặn tự phát sau khi chờ API.
 */
export function primeVietnameseTTS(): void {
  const audio = getSharedAudioElement();
  if (!audio || sharedAudioActive) {
    return;
  }
  try {
    audio.onplaying = null;
    audio.onended = null;
    audio.onerror = null;
    audio.onpause = null;
    audio.muted = true;
    audio.src = SILENT_UNLOCK_WAV;
    const playPromise = audio.play();
    if (playPromise) {
      void playPromise
        .then(() => {
          if (!sharedAudioActive) {
            audio.pause();
            audio.currentTime = 0;
          }
          audio.muted = false;
        })
        .catch(() => {
          audio.muted = false;
        });
    } else {
      audio.muted = false;
    }
  } catch {
    audio.muted = false;
  }
}

const STATIC_AUDIO_MAP: Record<string, string> = {
  'Chào bác! Cháu là Chạm An Tâm. Mỗi khi nhận đường link hay tin nhắn lạ từ Zalo, SMS, bác chỉ cần bấm Dán và Kiểm tra ngay hoặc chọn Chia sẻ vào Chạm An Tâm để cháu xem trước. Nếu an toàn cháu tự mở trang, nếu nguy hiểm cháu sẽ chặn lại và báo cho người thân hỗ trợ bác.':
    '/audio/guide-default.mp3',
  'Chào bác! Cháu là Chạm An Tâm. Mỗi khi nhận đường link hay tin nhắn lạ từ Zalo, SMS, bác chỉ cần bấm Dán và Kiểm tra ngay hoặc chọn Chia sẻ vào Chạm An Tâm để cháu xem trước. Nếu an toàn cháu tự mở trang, nếu nguy hiểm cháu sẽ chặn lại và báo cho Minh hỗ trợ bác.':
    '/audio/guide-demo-minh.mp3',
  'Trang web này có dấu hiệu giả mạo cơ quan nhà nước để tải phần mềm lạ vào điện thoại của bác. Chạm An Tâm đã chặn ngay lại để bảo vệ an toàn tài chính cho bác.':
    '/audio/layer1-gov-apk.mp3',
  'Đường link này dẫn đến tệp cài đặt lạ ngoài kho ứng dụng chính thức, có dấu hiệu rủi ro tài chính cao. Chạm An Tâm đã chặn lại ngay để bảo vệ điện thoại của bác.':
    '/audio/layer1-generic-apk.mp3',
  'Trang web này thuộc danh sách nguồn tin cậy chính thức, bác có thể yên tâm xem tiếp nhé.':
    '/audio/layer1-whitelist-safe.mp3',
  'Đường link này mời bác tải ứng dụng VNeID từ một nguồn lạ. Chạm An Tâm đã chặn để bảo vệ điện thoại của bác.':
    '/audio/demo-1-vneid.mp3',
  'Trang này giả danh ngân hàng để hỏi thông tin xác thực. Bác đừng nhập mật khẩu hay đọc mã OTP cho ai nhé.':
    '/audio/demo-2-bank.mp3',
  'Lời hứa lấy lại tiền bị lừa có thể dẫn tới một khoản phí mới. Bác đừng chuyển thêm tiền theo lời nhắn này nhé.':
    '/audio/demo-3-recovery.mp3',
  'Lời hứa trả lãi cao mỗi ngày cần được kiểm chứng. Bác nên trao đổi với người thân trước khi chuyển tiền.':
    '/audio/demo-4-invest.mp3',
  'Quảng cáo chữa khỏi bệnh chắc chắn cần được kiểm chứng. Bác hãy hỏi bác sĩ trước khi đổi thuốc hoặc điều trị.':
    '/audio/demo-5-medicine.mp3',
  'Đây là báo VnExpress nằm trong danh sách trang tin cậy của Chạm An Tâm. Bác cứ yên tâm đọc tin nhé.':
    '/audio/demo-6-vnexpress.mp3',
  'Đây là câu hỏi tra cứu sinh hoạt bình thường và an toàn. Bác cứ yên tâm xem kết quả nhé.':
    '/audio/demo-7-search-safe.mp3',
  'Trang rao bán này chưa được xác minh. Bác nên hỏi người thân trước khi đặt cọc.':
    '/audio/demo-8-cheap-shop.mp3',
  'Mã QR này dẫn tới tệp cài đặt VNeID giả mạo ngoài kho ứng dụng. Chạm An Tâm đã chặn để bảo vệ máy của bác.':
    '/audio/demo-9-qr-vneid.mp3',
  'Mã QR này dẫn tới báo VnExpress trong danh sách tin cậy của Chạm An Tâm. Bác cứ yên tâm mở xem nhé.':
    '/audio/demo-10-qr-vnexpress.mp3',
  'Ảnh chụp này giả danh cơ quan Công an yêu cầu giữ bí mật và chuyển tiền xác minh. Bác tuyệt đối không làm theo nhé.':
    '/audio/demo-11-img-police.mp3',
  'Ảnh chụp này là nội dung sinh hoạt bình thường, không có dấu hiệu lừa đảo. Bác cứ yên tâm nhé.':
    '/audio/demo-12-img-menu.mp3',
  ...Object.fromEntries(
    Object.values(VISHING_SCENARIO_CONFIG).map((item) => [item.elderMessage, item.audioPath])
  ),
};

function normalizeCacheKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function getCachedAudioUrl(key: string): string | undefined {
  const existing = clientAudioUrlCache.get(key);
  if (!existing) {
    return undefined;
  }
  clientAudioUrlCache.delete(key);
  clientAudioUrlCache.set(key, existing);
  return existing;
}

function putCachedAudioUrl(key: string, objectUrl: string): void {
  if (clientAudioUrlCache.has(key)) {
    const prev = clientAudioUrlCache.get(key);
    if (prev && prev !== objectUrl) {
      URL.revokeObjectURL(prev);
    }
    clientAudioUrlCache.delete(key);
  } else if (clientAudioUrlCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldestEntry = clientAudioUrlCache.entries().next().value;
    if (oldestEntry) {
      const [oldestKey, oldestUrl] = oldestEntry;
      URL.revokeObjectURL(oldestUrl);
      clientAudioUrlCache.delete(oldestKey);
    }
  }
  clientAudioUrlCache.set(key, objectUrl);
}

function stopAndDetachAudio(audio: HTMLAudioElement | null): void {
  if (!audio) {
    return;
  }
  audio.onplaying = null;
  audio.onended = null;
  audio.onerror = null;
  audio.onpause = null;
  try {
    audio.pause();
    audio.currentTime = 0;
  } catch {
    // Bỏ qua lỗi khi phần tử audio chưa sẵn sàng
  }
}

export interface UseVietnameseTTSReturn {
  /** Đang phát âm thanh ra loa */
  isSpeaking: boolean;
  /** Đang tải luồng âm thanh từ `/api/v1/tts` */
  isLoading: boolean;
  /** Văn bản hiện đang phát hoặc đang tải */
  activeText: string | null;
  /** Thông báo lỗi nhẹ (nếu có) */
  error: string | null;
  /** Trình duyệt chặn tự phát âm thanh khi chưa có thao tác chạm trước đó */
  autoplayBlocked: boolean;
  /** Phát đoạn văn bản tiếng Việt; tự động dừng âm thanh cũ nếu đang phát */
  speak: (text: string) => Promise<void>;
  /** Dừng ngay lập tức mọi âm thanh hoặc request đang chờ */
  stop: () => void;
  /** Bật/tắt phát đoạn văn bản */
  toggle: (text: string) => void;
}

/**
 * Hook phát giọng đọc nữ tiếng Việt nhẹ nhàng (ElevenLabs `eleven_flash_v2_5`) qua `POST /api/v1/tts`
 * bằng `new Audio(objectUrl)`, tự dừng âm thanh cũ khi phát đoạn mới hoặc chuyển màn hình,
 * và cache Blob URL phía trình duyệt để phát lại tức thì không tốn credit.
 */
export function useVietnameseTTS(): UseVietnameseTTSReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeText, setActiveText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const activeKeyRef = useRef<string | null>(null);
  const isActiveRef = useRef(false);

  const stop = useCallback(() => {
    requestSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;

    sharedAudioActive = false;
    stopAndDetachAudio(audioRef.current);
    audioRef.current = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Bỏ qua nếu speechSynthesis không khả dụng
      }
    }

    activeKeyRef.current = null;
    isActiveRef.current = false;
    setIsLoading(false);
    setIsSpeaking(false);
    setActiveText(null);
    setAutoplayBlocked(false);
  }, []);

  const speakWithSpeechSynthesis = useCallback(
    (key: string, seq: number): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return false;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(key);
        utterance.lang = 'vi-VN';
        utterance.rate = 0.94;
        const voices = window.speechSynthesis.getVoices();
        const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
        if (viVoice) {
          utterance.voice = viVoice;
        }
        utterance.onstart = () => {
          if (seq !== requestSeqRef.current) return;
          setIsLoading(false);
          setIsSpeaking(true);
          setAutoplayBlocked(false);
        };
        utterance.onend = () => {
          if (seq !== requestSeqRef.current) return;
          activeKeyRef.current = null;
          isActiveRef.current = false;
          setIsLoading(false);
          setIsSpeaking(false);
          setActiveText(null);
        };
        utterance.onerror = () => {
          if (seq !== requestSeqRef.current) return;
          activeKeyRef.current = null;
          isActiveRef.current = false;
          setIsLoading(false);
          setIsSpeaking(false);
          setActiveText(null);
        };
        setIsLoading(false);
        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const speak = useCallback(
    async (rawText: string) => {
      if (typeof window === 'undefined') {
        return;
      }

      const key = normalizeCacheKey(rawText);
      if (!key) {
        return;
      }

      // Luôn dừng âm thanh cũ và hủy request trước khi phát đoạn mới
      stop();

      const seq = requestSeqRef.current;
      activeKeyRef.current = key;
      isActiveRef.current = true;
      setActiveText(key);
      setError(null);
      setAutoplayBlocked(false);

      try {
        let objectUrl = getCachedAudioUrl(key);

        if (!objectUrl) {
          setIsLoading(true);
          const controller = new AbortController();
          abortControllerRef.current = controller;

          let blob: Blob | null = null;
          const staticPath = STATIC_AUDIO_MAP[key];
          if (staticPath) {
            try {
              const staticRes = await fetch(staticPath, { signal: controller.signal });
              if (staticRes.ok) {
                const candidate = await staticRes.blob();
                if (candidate.size > 0) blob = candidate;
              }
            } catch (err) {
              if (err instanceof DOMException && err.name === 'AbortError') throw err;
            }
          }

          if (!blob) {
            const response = await fetch('/api/v1/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: key }),
              signal: controller.signal,
            });

            if (!response.ok) {
              throw new Error(`TTS HTTP ${response.status}`);
            }

            const candidate = await response.blob();
            if (candidate.size === 0) {
              throw new Error('TTS returned empty audio blob');
            }
            blob = candidate;
          }

          if (seq !== requestSeqRef.current) {
            return;
          }

          objectUrl = URL.createObjectURL(blob);
          putCachedAudioUrl(key, objectUrl);
        }

        if (seq !== requestSeqRef.current) {
          return;
        }

        const audio = getSharedAudioElement() ?? new Audio();
        stopAndDetachAudio(audio);
        audio.muted = false;
        audio.preload = 'auto';
        audio.src = objectUrl;

        audio.onplaying = () => {
          if (seq !== requestSeqRef.current) {
            return;
          }
          sharedAudioActive = true;
          setIsLoading(false);
          setIsSpeaking(true);
          setAutoplayBlocked(false);
        };

        audio.onended = () => {
          if (seq !== requestSeqRef.current) {
            return;
          }
          sharedAudioActive = false;
          audioRef.current = null;
          activeKeyRef.current = null;
          isActiveRef.current = false;
          setIsLoading(false);
          setIsSpeaking(false);
          setActiveText(null);
        };

        audio.onerror = () => {
          if (seq !== requestSeqRef.current) {
            return;
          }
          sharedAudioActive = false;
          audioRef.current = null;
          if (!speakWithSpeechSynthesis(key, seq)) {
            activeKeyRef.current = null;
            isActiveRef.current = false;
            setIsLoading(false);
            setIsSpeaking(false);
            setActiveText(null);
            setError('Không thể phát âm thanh lúc này. Bác vui lòng bấm thử lại nhé.');
          }
        };

        audioRef.current = audio;
        sharedAudioActive = true;
        await audio.play();

        if (seq === requestSeqRef.current) {
          setIsLoading(false);
          setIsSpeaking(true);
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) {
          return;
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }

        sharedAudioActive = false;
        audioRef.current = null;

        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          activeKeyRef.current = null;
          isActiveRef.current = false;
          setIsLoading(false);
          setIsSpeaking(false);
          setActiveText(null);
          setAutoplayBlocked(true);
          return;
        }

        if (!speakWithSpeechSynthesis(key, seq)) {
          activeKeyRef.current = null;
          isActiveRef.current = false;
          setIsLoading(false);
          setIsSpeaking(false);
          setActiveText(null);
          setError('Tạm thời chưa phát được giọng đọc. Bác vui lòng bấm nghe lại nhé.');
        }
      }
    },
    [speakWithSpeechSynthesis, stop]
  );

  const toggle = useCallback(
    (rawText: string) => {
      const key = normalizeCacheKey(rawText);
      if (!key) {
        return;
      }

      if (isActiveRef.current && activeKeyRef.current === key) {
        stop();
        return;
      }

      void speak(key);
    },
    [speak, stop]
  );

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isSpeaking,
    isLoading,
    activeText,
    error,
    autoplayBlocked,
    speak,
    stop,
    toggle,
  };
}
