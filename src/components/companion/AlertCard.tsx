'use client';

import {
  Ban,
  CheckCircle2,
  Clock,
  Globe,
  HandHelping,
  HeartHandshake,
  Loader2,
  PhoneCall,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import type { AlertRow, AlertStatus } from '@/types';
import {
  formatExactTimeVi,
  formatRelativeTimeVi,
  formatTargetSnippet,
  getCategoryLabelVi,
  getEmpathyScript,
} from './utils';

export type ResolvableAlertStatus = Extract<AlertStatus, 'CONFIRMED_SCAM' | 'MARKED_SAFE'>;

export interface AlertCardProps {
  alert: AlertRow;
  elderName: string;
  nowMs: number;
  isNew?: boolean;
  resolvingStatus?: ResolvableAlertStatus | null;
  onResolve: (alertId: string, status: ResolvableAlertStatus) => void;
  onCallElder: (alert: AlertRow) => void;
}

export function AlertCard({
  alert,
  elderName,
  nowMs,
  isNew = false,
  resolvingStatus = null,
  onResolve,
  onCallElder,
}: AlertCardProps) {
  const isHighRiskBlocked = alert.alert_type === 'HIGH_RISK_BLOCKED';
  const canUnlock = !isHighRiskBlocked && alert.risk_level === 'MEDIUM';
  const isPending = alert.status === 'PENDING';
  const isConfirmedScam = alert.status === 'CONFIRMED_SCAM' || (!canUnlock && alert.status === 'MARKED_SAFE');
  const isMarkedSafe = canUnlock && alert.status === 'MARKED_SAFE';
  const isBusy = resolvingStatus !== null;

  const targetPreview = formatTargetSnippet(alert.target_value);
  const categoryLabel = getCategoryLabelVi(alert.category);
  const empathyScript = getEmpathyScript(alert, elderName);
  const relativeTime = formatRelativeTimeVi(alert.created_at, nowMs);
  const exactTime = formatExactTimeVi(alert.created_at);

  return (
    <article
      className={`rounded-2xl bg-surface p-5 shadow-[0_6px_20px_-10px_rgba(22,21,20,0.08)] transition-all duration-300 ${
        isNew ? 'outline outline-2 outline-warn/45' : ''
      }`}
      aria-label={alert.title}
    >
      {/* Hàng 1: Nhãn cảnh báo gọn + Thời gian */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isHighRiskBlocked ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-[13px] font-bold text-warn-dark">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              Đã chặn nguy hiểm
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-safe-soft px-3 py-1 text-[13px] font-bold text-safe-dark">
              <HandHelping className="h-4 w-4 shrink-0" aria-hidden="true" />
              {elderName} vừa nhờ xem giúp
            </span>
          )}

          {isNew ? (
            <span className="rounded-full bg-warn px-2.5 py-0.5 text-[12px] font-bold text-white">
              Mới
            </span>
          ) : null}
        </div>

        <time
          dateTime={alert.created_at}
          title={exactTime}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-muted tabular-nums"
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {relativeTime}
        </time>
      </div>

      {/* Hàng 2: Tiêu đề cảnh báo rõ nét */}
      <h3 className="mt-3 max-w-[65ch] break-words text-[18px] font-bold leading-snug text-foreground">
        {alert.title}
      </h3>

      {/* Hàng 3: Phân loại & Tên miền gọn 1 dòng */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
        <span className="font-semibold text-foreground">{categoryLabel}</span>
        <span aria-hidden="true">•</span>
        <span className="inline-flex min-w-0 max-w-full items-start gap-1.5">
          {targetPreview.isUrl ? (
            <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
          ) : (
            <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
          )}
          <span className="break-all font-mono text-[13px] text-muted select-all">
            {targetPreview.display}
          </span>
        </span>
      </div>

      {/* Hàng 4: Gợi ý cách trò chuyện giữ thể diện (không lồng viền) */}
      <div className="mt-4 rounded-2xl bg-safe-soft px-4 py-3.5">
        <p className="flex items-center gap-2 text-[13px] font-bold text-safe-dark">
          <HeartHandshake className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
          <span>Gợi ý cách trò chuyện cùng {elderName}</span>
        </p>
        <p className="mt-1.5 max-w-[52ch] text-[15px] leading-relaxed text-foreground">
          “{empathyScript}”
        </p>
        {isHighRiskBlocked && isPending ? (
          <p className="mt-2 max-w-[52ch] border-t border-safe/15 pt-2 text-[13px] font-medium leading-relaxed text-safe-dark">
            Kiểm tra nhanh: Hỏi nhẹ xem {elderName} đã đọc mã OTP hoặc mở Ví MoMo / ngân hàng chưa.
          </p>
        ) : null}
      </div>

      {/* Hàng 5: Các nút xử lý (vùng chạm lớn >= 48px-52px + hỗ trợ đổi lại nếu bấm nhầm) */}
      <div className="mt-4 flex flex-col gap-2.5 border-t border-border/60 pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {isPending ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onResolve(alert.id, 'CONFIRMED_SCAM')}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-warn px-4 py-2.5 text-[14px] font-bold text-white transition hover:bg-warn-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resolvingStatus === 'CONFIRMED_SCAM' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Ban className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Giữ chặn</span>
            </button>

            {canUnlock ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onResolve(alert.id, 'MARKED_SAFE')}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-surface-muted px-4 py-2.5 text-[14px] font-bold text-foreground transition hover:bg-safe-soft hover:text-safe-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resolvingStatus === 'MARKED_SAFE' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Unlock className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Xác nhận an toàn</span>
            </button>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            {isConfirmedScam ? (
              <>
                <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-warn-soft px-3.5 py-2 text-[14px] font-bold text-warn-dark">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Đã xác nhận lừa đảo — Đang giữ chặn</span>
                </span>
                {canUnlock ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onResolve(alert.id, 'MARKED_SAFE')}
                  className="min-h-11 cursor-pointer px-2 py-1 text-[13px] font-semibold text-muted underline hover:text-foreground disabled:opacity-60"
                >
                  Đổi sang Mở khóa
                </button>
                ) : null}
              </>
            ) : null}

            {isMarkedSafe ? (
              <>
                <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-safe-soft px-3.5 py-2 text-[14px] font-bold text-safe-dark">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Đã đánh dấu an toàn — Đã mở khóa</span>
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onResolve(alert.id, 'CONFIRMED_SCAM')}
                  className="min-h-11 cursor-pointer px-2 py-1 text-[13px] font-semibold text-muted underline hover:text-foreground disabled:opacity-60"
                >
                  Đổi sang Giữ chặn
                </button>
              </>
            ) : null}
          </div>
        )}

        <button
          type="button"
          onClick={() => onCallElder(alert)}
          className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-safe px-4 py-2.5 text-[14px] font-bold text-white transition hover:bg-safe-dark"
        >
          <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Gọi {elderName}</span>
        </button>
      </div>
    </article>
  );
}
