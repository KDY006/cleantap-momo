'use client';

import { useEffect, useRef, useState } from 'react';
import {
  HeartHandshake,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AlertRow } from '@/types';
import {
  formatCallDuration,
  formatTargetSnippet,
  getCategoryLabelVi,
  getEmpathyScript,
} from './utils';

export interface CallElderModalProps {
  alert: AlertRow;
  elderName: string;
  companionName: string;
  elderPhone?: string;
  demo?: boolean;
  onConfigurePhone?: () => void;
  onClose: () => void;
}

export function CallElderModal({
  alert,
  elderName,
  companionName,
  elderPhone,
  demo = false,
  onConfigurePhone,
  onClose,
}: CallElderModalProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const isConnected = elapsedSeconds >= 1;
  const empathyScript = getEmpathyScript(alert, elderName);
  const categoryLabel = getCategoryLabelVi(alert.category);
  const targetPreview = formatTargetSnippet(alert.target_value);

  useEffect(() => {
    if (!demo) return;
    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [demo]);

  // Quản lý Focus Trap & trả focus về nút gọi khi đóng hộp thoại
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const elderInitial = elderName.trim().charAt(0).toUpperCase() || 'M';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161514]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-elder-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl bg-background shadow-2xl"
      >
        {/* Đầu cuộc gọi tông Ngọc Lục Bảo đậm theo Logo */}
        <div className="relative bg-gradient-to-br from-safe to-safe-dark px-6 pt-6 pb-6 text-white">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ cuộc gọi"
            className="absolute top-4 right-4 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-2xl font-bold text-safe-dark">
              {elderInitial}
            </div>

            <h2
              id="call-elder-modal-title"
              className="mt-3 text-[22px] font-bold tracking-tight text-white"
            >
              {demo ? `Mô phỏng cuộc gọi cho ${elderName}` : `Chuẩn bị gọi ${elderName}`}
            </h2>

            {demo ? <p className="mt-1 flex items-center gap-2 text-[14px] font-medium text-safe-soft">
              <span>
                {isConnected
                  ? `Đang trò chuyện cùng ${companionName}`
                  : 'Đang đổ chuông...'}
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[14px] font-bold text-white tabular-nums">
                {formatCallDuration(elapsedSeconds)}
              </span>
            </p> : null}
          </div>
        </div>

        {/* Nội dung nhắc lời trò chuyện nhẹ nhàng (Không lồng viền) */}
        <div className="space-y-4 p-5 sm:p-6">
          <div className="rounded-2xl bg-surface p-4">
            <p className="flex items-center gap-2 text-[14px] font-bold text-safe-dark">
              <HeartHandshake className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
              <span>Lời gợi ý hỏi thăm giữ thể diện cho {elderName}</span>
            </p>

            <p className="mt-2.5 text-[16px] font-medium leading-relaxed text-foreground sm:text-[17px]">
              “{empathyScript}”
            </p>

            <div className="mt-3.5 grid grid-cols-1 gap-2 pt-2 text-[13px] font-semibold text-muted sm:grid-cols-3">
              <span className="rounded-xl bg-background px-3 py-2">
                1. Hỏi thăm bình tĩnh
              </span>
              <span className="rounded-xl bg-background px-3 py-2">
                2. Không trách mắng
              </span>
              <span className="rounded-xl bg-background px-3 py-2">
                3. Trấn an đã an toàn
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-surface-muted px-4 py-3 text-[13px] text-muted">
            <p className="font-bold text-foreground">{alert.title}</p>
            <p className="mt-0.5">
              {categoryLabel} • <span className="font-mono">{targetPreview.display}</span>
            </p>
          </div>

          {/* Hàng nút điều khiển cuộc gọi (>= 52px) */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {demo ? <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                className={`inline-flex min-h-[52px] cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 text-[14px] font-bold transition ${
                  isMuted
                    ? 'bg-warn-soft text-warn-dark'
                    : 'bg-surface text-foreground hover:bg-surface-muted'
                }`}
                aria-pressed={isMuted}
              >
                {isMuted ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4 text-safe" aria-hidden="true" />
                )}
                <span>{isMuted ? 'Đang tắt mic' : 'Mic bật'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSpeakerOn((prev) => !prev)}
                className={`inline-flex min-h-[52px] cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 text-[14px] font-bold transition ${
                  isSpeakerOn
                    ? 'bg-safe-soft text-safe-dark'
                    : 'bg-surface text-foreground hover:bg-surface-muted'
                }`}
                aria-pressed={isSpeakerOn}
              >
                {isSpeakerOn ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Loa ngoài</span>
              </button>
            </div> : null}

            {elderPhone ? (
              <a
                href={`tel:${elderPhone}`}
                className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe px-4 text-[14px] font-bold text-white transition hover:bg-safe-dark"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>Gọi máy thật</span>
              </a>
            ) : onConfigurePhone ? (
              <button
                type="button"
                onClick={onConfigurePhone}
                className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-safe-soft px-4 text-[14px] font-bold text-safe-dark transition hover:bg-safe hover:text-white"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>Lưu số gọi thật</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[52px] min-w-[140px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-warn px-5 text-[15px] font-bold text-white transition hover:bg-warn-dark"
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" />
              <span>Kết thúc cuộc gọi</span>
            </button>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-muted">
            <PhoneCall className="h-3.5 w-3.5 text-safe" aria-hidden="true" />
            <span>Màn hình cuộc gọi hỗ trợ Người đồng hành tin cậy</span>
          </p>
        </div>
      </div>
    </div>
  );
}
