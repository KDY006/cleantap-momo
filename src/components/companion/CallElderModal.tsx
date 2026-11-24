'use client';

import { useEffect, useState } from 'react';
import {
  HeartHandshake,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  ShieldCheck,
  Sparkles,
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
  onClose: () => void;
}

export function CallElderModal({
  alert,
  elderName,
  companionName,
  onClose,
}: CallElderModalProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);

  const isConnected = elapsedSeconds >= 1;
  const empathyScript = getEmpathyScript(alert, elderName);
  const categoryLabel = getCategoryLabelVi(alert.category);
  const targetPreview = formatTargetSnippet(alert.target_value);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const elderInitial = elderName.trim().charAt(0).toUpperCase() || 'M';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-elder-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-stone-200 bg-[#FAF9F6] shadow-2xl">
        {/* Thanh đầu cuộc gọi tông Xanh Ngọc ấm áp */}
        <div className="relative bg-gradient-to-br from-[#0D9488] via-[#0F766E] to-[#115E59] px-6 pt-6 pb-7 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ cuộc gọi"
            className="absolute top-4 right-4 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-[#CCFBF1]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Cuộc gọi Tổ tư vấn gia đình • {companionName}
            </span>

            {/* Avatar kèm hiệu ứng sóng cuộc gọi nhẹ nhàng */}
            <div className="relative mt-4 flex items-center justify-center">
              <span
                className="absolute h-24 w-24 animate-ping rounded-full bg-[#CCFBF1]/25"
                style={{ animationDuration: '2.2s' }}
                aria-hidden="true"
              />
              <span
                className="absolute h-20 w-20 rounded-full bg-white/15"
                aria-hidden="true"
              />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#CCFBF1] bg-white text-2xl font-bold text-[#0F766E] shadow-md">
                {elderInitial}
              </div>
            </div>

            <h2
              id="call-elder-modal-title"
              className="mt-3 text-xl font-bold tracking-tight text-white"
            >
              Đang gọi cho {elderName}
            </h2>

            <div className="mt-1.5 flex items-center gap-2 text-sm font-medium text-[#CCFBF1]">
              <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-[#99F6E4]" />
              <span>{isConnected ? 'Đang trò chuyện' : 'Đang đổ chuông...'}</span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-sm font-semibold text-white">
                {formatCallDuration(elapsedSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* Nội dung Teleprompter AI Empathy Script ghim ngay trên màn hình gọi */}
        <div className="space-y-4 p-5 sm:p-6">
          <div className="rounded-2xl border-2 border-[#0D9488]/30 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
                  <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-bold tracking-wide text-[#0F766E] uppercase">
                  Thẻ nhắc lời AI (Teleprompter)
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Giữ thể diện cho {elderName}
              </span>
            </div>

            <p className="mt-3 text-base font-medium leading-relaxed text-stone-900 sm:text-[17px]">
              “{empathyScript}”
            </p>

            {/* 3 nguyên tắc vàng khi trò chuyện */}
            <div className="mt-3.5 grid grid-cols-1 gap-1.5 border-t border-stone-100 pt-3 text-xs text-stone-600 sm:grid-cols-3">
              <div className="rounded-lg bg-[#FAF9F6] px-2.5 py-1.5 font-medium">
                1. Hỏi thăm bình tĩnh
              </div>
              <div className="rounded-lg bg-[#FAF9F6] px-2.5 py-1.5 font-medium">
                2. Không trách mắng
              </div>
              <div className="rounded-lg bg-[#FAF9F6] px-2.5 py-1.5 font-medium">
                3. Trấn an đã an toàn
              </div>
            </div>
          </div>

          {/* Tóm tắt nhanh ngữ cảnh cảnh báo để người con nắm thông tin */}
          <div className="rounded-xl border border-stone-200 bg-white/80 px-4 py-3 text-xs text-stone-600">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-stone-800">Tình huống vừa ghi nhận:</span>
              <span className="rounded-full bg-[#FFEDD5] px-2 py-0.5 text-[11px] font-semibold text-[#C2410C]">
                Rủi ro {alert.risk_score}/100
              </span>
            </div>
            <p className="mt-1 font-medium text-stone-800">{alert.title}</p>
            <p className="mt-0.5 text-stone-500">
              {categoryLabel} • <span className="font-mono">{targetPreview.display}</span>
            </p>
          </div>

          {/* Hàng nút điều khiển cuộc gọi */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                className={`inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-semibold transition ${
                  isMuted
                    ? 'border-[#FDBA74] bg-[#FFEDD5] text-[#C2410C]'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
                aria-pressed={isMuted}
              >
                {isMuted ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />
                )}
                {isMuted ? 'Đang tắt mic' : 'Mic bật'}
              </button>

              <button
                type="button"
                onClick={() => setIsSpeakerOn((prev) => !prev)}
                className={`inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-semibold transition ${
                  isSpeakerOn
                    ? 'border-[#99F6E4] bg-[#CCFBF1]/60 text-[#0F766E]'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
                aria-pressed={isSpeakerOn}
              >
                {isSpeakerOn ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
                Loa ngoài
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#EA580C] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C2410C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" />
              Kết thúc cuộc gọi
            </button>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-stone-500">
            <PhoneCall className="h-3 w-3 text-[#0D9488]" aria-hidden="true" />
            Màn hình cuộc gọi mô phỏng phục vụ trải nghiệm Người đồng hành tin cậy
          </p>
        </div>
      </div>
    </div>
  );
}
