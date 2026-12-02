'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Phone,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import type { FamilySettingsRow, UpdateFamilySettingsRequest } from '@/types';

export const ELDER_PHONE_STORAGE_KEY = 'cleantap_elder_phone_number';

export interface FamilyPairingModalProps {
  deviceId: string;
  elderName: string;
  companionName: string;
  pairingCode: string;
  initialElderPhone?: string;
  onSaved: (updated: Partial<FamilySettingsRow>, elderPhone: string) => void;
  onClose: () => void;
}

export function FamilyPairingModal({
  deviceId,
  elderName,
  companionName,
  pairingCode,
  initialElderPhone = '',
  onSaved,
  onClose,
}: FamilyPairingModalProps) {
  const [elderInput, setElderInput] = useState(elderName);
  const [companionInput, setCompanionInput] = useState(companionName);
  const [phoneInput, setPhoneInput] = useState(initialElderPhone);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const pairingLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/elder?device_id=${encodeURIComponent(deviceId)}`
      : `/elder?device_id=${encodeURIComponent(deviceId)}`;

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

  const handleCopy = async (value: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Bỏ qua nếu clipboard bị chặn
    }
  };

  const handleSave = async () => {
    const trimmedElder = elderInput.trim() || 'Mẹ';
    const trimmedCompanion = companionInput.trim() || 'Minh (Con trai)';
    const cleanedPhone = phoneInput.replace(/[^\d+]/g, '').trim();

    setIsSaving(true);
    setSaveError(null);

    try {
      const payload: UpdateFamilySettingsRequest = {
        device_id: deviceId,
        elder_name: trimmedElder,
        companion_name: trimmedCompanion,
      };

      const res = await fetch('/api/v1/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error('Không thể lưu cài đặt lúc này.');
      }

      const updated = (await res.json()) as Partial<FamilySettingsRow>;
      try {
        if (cleanedPhone) {
          window.localStorage.setItem(ELDER_PHONE_STORAGE_KEY, cleanedPhone);
        } else {
          window.localStorage.removeItem(ELDER_PHONE_STORAGE_KEY);
        }
      } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
      }

      onSaved(updated, cleanedPhone);
      onClose();
    } catch {
      setSaveError('Chưa lưu được thay đổi. Bạn vui lòng bấm thử lại nhé.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161514]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="family-pairing-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-background p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-safe-soft text-safe-dark">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="family-pairing-modal-title"
                className="text-[19px] font-bold text-foreground"
              >
                Kết nối &amp; Hồ sơ Gia đình
              </h2>
              <p className="text-[13px] text-muted">
                Ghép đôi không cần mật khẩu giữa MoMo Mini App và máy Bố/Mẹ
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ kết nối gia đình"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-surface text-muted transition hover:bg-surface-muted hover:text-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Khối Mã ghép đôi 6 số & Link cài đặt nhanh cho máy Bố/Mẹ */}
        <div className="mt-4 space-y-3 rounded-2xl bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-semibold text-muted">
                Mã ghép đôi 6 số của gia đình
              </p>
              <p className="mt-0.5 font-mono text-[24px] font-bold tracking-widest text-safe-dark tabular-nums">
                {pairingCode}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(pairingCode, 'code')}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-surface-muted px-3.5 py-2 text-[13px] font-bold text-foreground transition hover:bg-border/70"
              >
                {copiedType === 'code' ? (
                  <Check className="h-4 w-4 text-safe" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 text-muted" aria-hidden="true" />
                )}
                <span>{copiedType === 'code' ? 'Đã chép mã' : 'Chép mã'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy(pairingLink, 'link')}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-safe-soft px-3.5 py-2 text-[13px] font-bold text-safe-dark transition hover:bg-[#cfeae0]"
              >
                {copiedType === 'link' ? (
                  <Check className="h-4 w-4 text-safe" aria-hidden="true" />
                ) : (
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {copiedType === 'link'
                    ? 'Đã chép link mở máy Bố/Mẹ'
                    : 'Chép link cài máy Bố/Mẹ'}
                </span>
              </button>
            </div>
          </div>

          <p className="max-w-[54ch] text-[13px] leading-relaxed text-muted">
            <Smartphone className="mr-1 inline h-3.5 w-3.5 text-safe" aria-hidden="true" />
            Gửi link trên qua Zalo cho Bố/Mẹ rồi chọn <strong>Thêm vào màn hình chính</strong> (hoặc đặt App Chạm An Tâm làm Trình duyệt mặc định trên Android).
          </p>
        </div>

        {/* Tùy chỉnh tên thân mật & số điện thoại gọi nhanh */}
        <div className="mt-4 space-y-3 rounded-2xl bg-surface p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pairing-elder-name"
                className="block text-[13px] font-bold text-foreground"
              >
                Tên gọi thân mật Bố/Mẹ
              </label>
              <input
                id="pairing-elder-name"
                type="text"
                value={elderInput}
                onChange={(e) => setElderInput(e.target.value)}
                placeholder="VD: Mẹ, Bố, Bà ngoại"
                className="mt-1 min-h-[46px] w-full rounded-xl bg-background px-3.5 text-[15px] text-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="pairing-companion-name"
                className="block text-[13px] font-bold text-foreground"
              >
                Tên Người đồng hành
              </label>
              <input
                id="pairing-companion-name"
                type="text"
                value={companionInput}
                onChange={(e) => setCompanionInput(e.target.value)}
                placeholder="VD: Minh (Con trai)"
                className="mt-1 min-h-[46px] w-full rounded-xl bg-background px-3.5 text-[15px] text-foreground"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="pairing-elder-phone"
              className="flex items-center gap-1.5 text-[13px] font-bold text-foreground"
            >
              <Phone className="h-3.5 w-3.5 text-safe" aria-hidden="true" />
              <span>Số điện thoại của {elderInput.trim() || 'Bố/Mẹ'} (để bấm gọi thật khi cần)</span>
            </label>
            <input
              id="pairing-elder-phone"
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="VD: 0901234567 (chỉ lưu trên máy của bạn)"
              className="mt-1 min-h-[46px] w-full rounded-xl bg-background px-3.5 text-[15px] text-foreground tabular-nums"
            />
          </div>
        </div>

        {saveError ? (
          <p role="alert" className="mt-3 text-[13px] font-semibold text-warn-dark">
            {saveError}
          </p>
        ) : null}

        <div className="mt-4 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl bg-surface px-4 text-[14px] font-bold text-muted transition hover:bg-surface-muted hover:text-foreground"
          >
            Đóng
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-safe px-5 text-[14px] font-bold text-white transition hover:bg-safe-dark disabled:opacity-65"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Lưu cài đặt gia đình</span>
          </button>
        </div>
      </div>
    </div>
  );
}
