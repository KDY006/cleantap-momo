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
  const isPending = alert.status === 'PENDING';
  const isConfirmedScam = alert.status === 'CONFIRMED_SCAM';
  const isMarkedSafe = alert.status === 'MARKED_SAFE';
  const isBusy = resolvingStatus !== null;

  const targetPreview = formatTargetSnippet(alert.target_value);
  const categoryLabel = getCategoryLabelVi(alert.category);
  const empathyScript = getEmpathyScript(alert, elderName);
  const relativeTime = formatRelativeTimeVi(alert.created_at, nowMs);
  const exactTime = formatExactTimeVi(alert.created_at);

  return (
    <article
      className={`rounded-2xl bg-white p-5 shadow-sm transition-all duration-300 ${
        isNew ? 'ring-2 ring-warn/35 shadow-md' : ''
      }`}
      aria-label={alert.title}
    >
      {/* Hàng 1: Nhãn loại cảnh báo tối giản + Điểm rủi ro + Thời gian */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          {isHighRiskBlocked ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-[12px] font-semibold text-warn-dark">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Cảnh báo chặn khẩn cấp
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0FDFA] px-3 py-1 text-[12px] font-semibold text-safe-dark">
              <HandHelping className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {elderName} vừa nhờ xem giúp
            </span>
          )}

          <span className="text-[12px] font-semibold text-stone-500">
            Rủi ro {alert.risk_score}/100
          </span>

          {isNew ? (
            <span className="rounded-full bg-warn px-2 py-0.5 text-[11px] font-bold text-white uppercase">
              Mới
            </span>
          ) : null}
        </div>

        <time
          dateTime={alert.created_at}
          title={exactTime}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-stone-400"
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {relativeTime}
        </time>
      </div>

      {/* Hàng 2: Tiêu đề cảnh báo rõ nét */}
      <h3 className="mt-3 text-[17px] font-bold leading-snug text-stone-900">
        {alert.title}
      </h3>

      {/* Hàng 3: Phân loại & Tên miền / Nội dung gọn 1 dòng */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-stone-500">
        <span className="font-medium text-stone-700">{categoryLabel}</span>
        <span aria-hidden="true">•</span>
        <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
          {targetPreview.isUrl ? (
            <Globe className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
          ) : (
            <Search className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
          )}
          <span className="truncate font-mono text-[12px] text-stone-600 select-all">
            {targetPreview.display}
          </span>
        </span>
      </div>

      {/* Hàng 4: Hộp "Gợi ý cách trò chuyện" nền xanh ngọc nhạt dịu mắt */}
      <div className="mt-4 rounded-2xl bg-[#F0FDFA] px-4 py-3.5">
        <div className="flex items-center gap-2 text-[13px] font-bold text-safe-dark">
          <HeartHandshake className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
          <span>Gợi ý cách trò chuyện</span>
        </div>
        <p className="mt-1.5 text-[14px] leading-relaxed text-stone-800 sm:text-[15px]">
          “{empathyScript}”
        </p>
      </div>

      {/* Hàng 5: Hành động xử lý & Gọi điện cho Mẹ */}
      <div className="mt-4 flex flex-col gap-2.5 border-t border-stone-100 pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {isPending ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onResolve(alert.id, 'CONFIRMED_SCAM')}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-warn px-3.5 py-2 text-[13px] font-semibold text-white shadow-2xs transition hover:bg-warn-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resolvingStatus === 'CONFIRMED_SCAM' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Ban className="h-4 w-4" aria-hidden="true" />
              )}
              Giữ chặn (Lừa đảo)
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => onResolve(alert.id, 'MARKED_SAFE')}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-stone-100 px-3.5 py-2 text-[13px] font-semibold text-stone-700 transition hover:bg-[#CCFBF1]/70 hover:text-safe-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resolvingStatus === 'MARKED_SAFE' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Unlock className="h-4 w-4" aria-hidden="true" />
              )}
              Mở khóa (An toàn)
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {isConfirmedScam ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-warn-soft/75 px-3 py-1.5 text-[13px] font-semibold text-warn-dark">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Đã xác nhận lừa đảo — Đang giữ chặn
              </span>
            ) : null}
            {isMarkedSafe ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0FDFA] px-3 py-1.5 text-[13px] font-semibold text-safe-dark">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Đã đánh dấu an toàn — Đã mở khóa
              </span>
            ) : null}
          </div>
        )}

        <button
          type="button"
          onClick={() => onCallElder(alert)}
          className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-safe px-4 py-2 text-[13px] font-semibold text-white shadow-2xs transition hover:bg-safe-dark"
        >
          <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
          Gọi điện cho {elderName}
        </button>
      </div>
    </article>
  );
}
