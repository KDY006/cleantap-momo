'use client';

import {
  Ban,
  CheckCircle2,
  Clock,
  HandHelping,
  HeartHandshake,
  Link2,
  Loader2,
  PhoneCall,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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

  const riskBadgeStyle =
    alert.risk_score >= 75
      ? 'bg-[#FFEDD5] text-[#C2410C] border-[#FDBA74]'
      : alert.risk_score >= 40
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-[#CCFBF1]/70 text-[#0F766E] border-[#99F6E4]';

  const cardBorderStyle = isNew
    ? 'border-[#EA580C] ring-2 ring-[#FFEDD5] shadow-md'
    : isHighRiskBlocked && isPending
      ? 'border-[#FDBA74] shadow-sm'
      : 'border-[#E7E5E4] shadow-xs';

  const leftAccentClass = isMarkedSafe
    ? 'bg-[#0D9488]'
    : isHighRiskBlocked
      ? 'bg-[#EA580C]'
      : 'bg-amber-500';

  return (
    <article
      className={`relative overflow-hidden rounded-2xl border bg-white transition-all duration-300 ${cardBorderStyle}`}
      aria-label={alert.title}
    >
      {/* Thanh nhấn trái phân biệt trực quan loại cảnh báo */}
      <div className={`absolute inset-y-0 left-0 w-1.5 ${leftAccentClass}`} aria-hidden="true" />

      <div className="p-4 pl-5 sm:p-5 sm:pl-6">
        {/* Hàng trên: Badge loại cảnh báo + Điểm rủi ro + Thời gian */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isHighRiskBlocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDBA74] bg-[#FFEDD5] px-3 py-1 text-xs font-semibold text-[#C2410C]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Cảnh báo chặn khẩn cấp
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#99F6E4] bg-[#CCFBF1]/60 px-3 py-1 text-xs font-semibold text-[#0F766E]">
                <HandHelping className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {elderName} vừa nhờ xem giúp
              </span>
            )}

            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${riskBadgeStyle}`}
            >
              Điểm rủi ro: {alert.risk_score}/100
            </span>

            {isNew && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EA580C] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                Mới
              </span>
            )}
          </div>

          <time
            dateTime={alert.created_at}
            title={exactTime}
            className="inline-flex items-center gap-1 text-xs font-medium text-stone-500"
          >
            <Clock className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
            {relativeTime}
          </time>
        </div>

        {/* Tiêu đề cảnh báo */}
        <h3 className="mt-3 text-base font-bold leading-snug text-stone-900 sm:text-[17px]">
          {alert.title}
        </h3>

        {/* Danh mục & Đoạn trích mục tiêu đã làm sạch (không bấm trực tiếp) */}
        <div className="mt-2.5 flex flex-col gap-2 rounded-xl border border-stone-200/80 bg-[#FAF9F6] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  isHighRiskBlocked ? 'bg-[#EA580C]' : 'bg-[#0D9488]'
                }`}
                aria-hidden="true"
              />
              Phân loại: {categoryLabel}
            </span>
            <span className="text-[11px] font-medium text-stone-500">
              {targetPreview.label}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-700">
            {targetPreview.isUrl ? (
              <Link2 className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" aria-hidden="true" />
            ) : (
              <Search className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" aria-hidden="true" />
            )}
            <span className="truncate font-mono text-[12px] text-stone-700 select-all">
              {targetPreview.display}
            </span>
          </div>
        </div>

        {/* Hộp nổi bật: Gợi ý cách trò chuyện (AI Empathy Script) */}
        <div className="mt-3.5 rounded-xl border border-[#0D9488]/25 bg-gradient-to-br from-[#CCFBF1]/45 via-[#FAF9F6] to-amber-50/40 p-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0D9488] text-white shadow-xs">
              <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold tracking-tight text-[#0F766E] sm:text-[13px]">
                Gợi ý cách trò chuyện (AI Empathy Script)
              </span>
              <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-stone-800">
            “{empathyScript}”
          </p>
        </div>

        {/* Thanh hành động & Trạng thái xử lý */}
        <div className="mt-4 flex flex-col gap-2.5 border-t border-stone-100 pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {isPending ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onResolve(alert.id, 'CONFIRMED_SCAM')}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#C2410C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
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
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#0D9488]/40 bg-[#CCFBF1]/45 px-3.5 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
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
              {isConfirmedScam && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDBA74] bg-[#FFEDD5]/80 px-3 py-2 text-xs font-semibold text-[#C2410C] sm:text-sm">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Đã xác nhận lừa đảo — Đang giữ chặn
                </span>
              )}
              {isMarkedSafe && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#99F6E4] bg-[#CCFBF1]/70 px-3 py-2 text-xs font-semibold text-[#0F766E] sm:text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Đã đánh dấu an toàn — Đã mở khóa
                </span>
              )}
            </div>
          )}

          {/* Nút giả lập gọi điện cho Mẹ (luôn sẵn sàng kèm Empathy Teleprompter) */}
          <button
            type="button"
            onClick={() => onCallElder(alert)}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0F766E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] sm:text-sm"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            Gọi điện cho {elderName}
          </button>
        </div>
      </div>
    </article>
  );
}
