'use client';

/**
 * Helper trình duyệt cho Web Speech Recognition tiếng Việt (vi-VN):
 * - STT (Speech-to-Text): nhận diện giọng nói tiếng Việt cho Tìm kiếm sạch.
 * (Giọng đọc TTS tiếng Việt đã được nâng cấp sang Microsoft Edge Neural TTS tại `useVietnameseTTS.ts`.)
 */

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly length: number;
  readonly isFinal: boolean;
  item(index: number): SpeechRecognitionAlternativeLike;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  item(index: number): SpeechRecognitionResultLike;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
  onresult:
    | ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionEventLike) => void)
    | null;
  onerror:
    | ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionErrorEventLike) => void)
    | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructorLike;
  webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
}

export interface SpeechRecognitionCallbacks {
  onStart?: () => void;
  onResult: (transcript: string) => void;
  onError?: (friendlyMessage: string) => void;
  onEnd?: () => void;
}

export interface SpeechRecognitionController {
  supported: boolean;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const win = window as WindowWithSpeechRecognition;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

function mapRecognitionErrorToVietnamese(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Trình duyệt chưa được cấp quyền micro. Bác hãy cho phép micro hoặc gõ chữ vào ô tìm kiếm nhé.';
    case 'no-speech':
      return 'Chạm Sạch chưa nghe rõ giọng bác. Bác vui lòng bấm lại nút Micro và nói chậm rõ hơn nhé.';
    case 'audio-capture':
      return 'Không tìm thấy micro trên thiết bị này. Bác vui lòng gõ từ khóa vào ô tìm kiếm nhé.';
    case 'network':
      return 'Kết nối mạng đang chậm nên chưa nhận diện được giọng nói. Bác thử lại giúp cháu nhé.';
    case 'aborted':
      return '';
    default:
      return 'Không thể nhận diện giọng nói lúc này. Bác vui lòng gõ từ khóa vào ô tìm kiếm nhé.';
  }
}

/**
 * Khởi tạo bộ nhận diện giọng nói tiếng Việt (vi-VN) có fallback thân thiện nếu trình duyệt không hỗ trợ.
 */
export function createVietnameseSpeechRecognition(
  callbacks: SpeechRecognitionCallbacks
): SpeechRecognitionController {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      start: () => {
        callbacks.onError?.(
          'Tính năng tìm kiếm bằng giọng nói chưa sẵn sàng. Bác vui lòng gõ từ khóa vào ô tìm kiếm nhé.'
        );
      },
      stop: () => {},
    };
  }

  const win = window as WindowWithSpeechRecognition;
  const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!SpeechRecognitionCtor) {
    return {
      supported: false,
      start: () => {
        callbacks.onError?.(
          'Trình duyệt này chưa hỗ trợ tìm kiếm bằng giọng nói (nên dùng Chrome hoặc Edge). Bác có thể gõ từ khóa vào ô tìm kiếm nhé.'
        );
      },
      stop: () => {},
    };
  }

  let recognition: SpeechRecognitionInstanceLike | null = null;
  let active = false;

  const start = () => {
    try {
      if (recognition && active) {
        recognition.stop();
      }
      const instance = new SpeechRecognitionCtor();
      instance.lang = 'vi-VN';
      instance.interimResults = false;
      instance.continuous = false;
      instance.maxAlternatives = 1;

      instance.onstart = () => {
        active = true;
        callbacks.onStart?.();
      };

      instance.onresult = (event: SpeechRecognitionEventLike) => {
        const firstResult = event.results?.[0];
        const transcript = firstResult?.[0]?.transcript?.trim() ?? '';
        if (transcript) {
          callbacks.onResult(transcript);
        } else {
          callbacks.onError?.(
            'Chạm Sạch chưa nghe rõ từ khóa. Bác vui lòng bấm Micro và thử nói lại nhé.'
          );
        }
      };

      instance.onerror = (event: SpeechRecognitionErrorEventLike) => {
        active = false;
        const message = mapRecognitionErrorToVietnamese(event.error);
        if (message) {
          callbacks.onError?.(message);
        }
      };

      instance.onend = () => {
        active = false;
        callbacks.onEnd?.();
      };

      recognition = instance;
      instance.start();
    } catch {
      active = false;
      callbacks.onError?.(
        'Không thể bật micro lúc này. Bác vui lòng kiểm tra quyền micro hoặc gõ chữ vào ô tìm kiếm nhé.'
      );
      callbacks.onEnd?.();
    }
  };

  const stop = () => {
    if (recognition && active) {
      try {
        recognition.stop();
      } catch {
        // Bỏ qua lỗi khi recognition đã kết thúc
      }
    }
    active = false;
  };

  return {
    supported: true,
    start,
    stop,
  };
}
