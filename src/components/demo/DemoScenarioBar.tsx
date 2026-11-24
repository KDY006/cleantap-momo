'use client';

import type { ReactNode } from 'react';
import {
  Globe,
  Loader2,
  MessageCircle,
  MessageSquare,
  Newspaper,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { DemoScenario, ProtectionLevel, RiskLevel } from '@/types';
import { DEMO_SCENARIOS } from './scenarios';

export interface DemoScenarioBarProps {
  protectionLevel: ProtectionLevel;
  onProtectionLevelChange: (level: ProtectionLevel) => Promise<void> | void;
  onSelectScenario: (scenario: DemoScenario) => void;
  activeScenarioId?: number | null;
  isUpdatingProtection?: boolean;
  isBusy?: boolean;
}

function getChannelIcon(channel: DemoScenario['channel']): ReactNode {
  switch (channel) {
    case 'Zalo':
      return <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'SMS':
      return <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'Facebook':
      return <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'Tin tức':
      return <Newspaper className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'Tìm kiếm':
    default:
      return <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

function stripChannelPrefix(label: string): string {
  return label.replace(/^\[[^\]]+\]\s*/, '');
}

function getRiskAccent(riskLevel: RiskLevel): {
  dotClass: string;
  labelClass: string;
  activeClass: string;
  shortTag: string;
} {
  switch (riskLevel) {
    case 'HIGH':
      return {
        dotClass: 'bg-warn',
        labelClass: 'text-warn-dark',
        activeClass: 'bg-[#FFF7ED] ring-2 ring-warn/65 shadow-sm',
        shortTag: 'Cao',
      };
    case 'MEDIUM':
      return {
        dotClass: 'bg-amber-400',
        labelClass: 'text-amber-700',
        activeClass: 'bg-amber-50/80 ring-2 ring-amber-400/70 shadow-sm',
        shortTag: 'TB',
      };
    case 'LOW':
    default:
      return {
        dotClass: 'bg-safe',
        labelClass: 'text-safe-dark',
        activeClass: 'bg-[#F0FDFA] ring-2 ring-safe/65 shadow-sm',
        shortTag: 'Sạch',
      };
  }
}

export function DemoScenarioBar({
  protectionLevel,
  onProtectionLevelChange,
  onSelectScenario,
  activeScenarioId = null,
  isUpdatingProtection = false,
  isBusy = false,
}: DemoScenarioBarProps) {
  return (
    <header className="w-full bg-white shadow-sm">
      <div className="mx-auto max-w-[1440px] px-4 py-3.5 sm:px-6">
        {/* Hàng 1: Thương hiệu tối giản + Bộ chuyển chế độ kiểu Apple Health */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-safe text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-[19px] font-bold tracking-tight text-stone-900">
                  Chạm Sạch
                </span>
                <span className="text-[13px] font-semibold text-safe-dark">
                  CleanTap
                </span>
              </div>
              <p className="text-[13px] text-stone-500">
                Lá chắn mở link an toàn &amp; Người đồng hành tin cậy
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-[13px] font-medium text-stone-500 md:inline">
              Mức bảo vệ
            </span>
            <div
              role="group"
              aria-label="Chọn chế độ bảo vệ"
              className="inline-flex rounded-full bg-stone-100 p-1"
            >
              <button
                type="button"
                disabled={isUpdatingProtection}
                aria-pressed={protectionLevel === 'BASIC'}
                onClick={() => {
                  if (protectionLevel !== 'BASIC') {
                    void onProtectionLevelChange('BASIC');
                  }
                }}
                className={`flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-4 py-1 text-[13px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-70 ${
                  protectionLevel === 'BASIC'
                    ? 'bg-white text-safe-dark shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {isUpdatingProtection && protectionLevel !== 'BASIC' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Cơ bản</span>
              </button>

              <button
                type="button"
                disabled={isUpdatingProtection}
                aria-pressed={protectionLevel === 'STRICT'}
                onClick={() => {
                  if (protectionLevel !== 'STRICT') {
                    void onProtectionLevelChange('STRICT');
                  }
                }}
                className={`flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-4 py-1 text-[13px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-70 ${
                  protectionLevel === 'STRICT'
                    ? 'bg-safe text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {isUpdatingProtection && protectionLevel !== 'STRICT' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Nghiêm ngặt</span>
              </button>
            </div>
          </div>
        </div>

        {/* Hàng 2: 7 kịch bản dùng thử nhanh — nền trắng sạch, đổ bóng nhẹ */}
        <div className="mt-3 pt-3 border-t border-stone-100">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-stone-600">
              Kịch bản dùng thử nhanh cho Giám khảo (7 tình huống)
            </span>
            <div className="hidden items-center gap-4 text-[12px] text-stone-500 sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-warn" />
                Nguy hiểm cao
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Trung bình (Bác nhờ con)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-safe" />
                An toàn
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {DEMO_SCENARIOS.map((scenario) => {
              const accent = getRiskAccent(scenario.expectedRiskLevel);
              const isActive = activeScenarioId === scenario.id;
              const shortTitle = stripChannelPrefix(scenario.label);

              return (
                <button
                  key={scenario.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectScenario(scenario)}
                  title={`${scenario.label} — ${scenario.inputValue}\n${scenario.description}`}
                  className={`group flex min-h-[64px] cursor-pointer flex-col justify-between rounded-2xl px-3 py-2.5 text-left transition-all disabled:cursor-wait disabled:opacity-70 ${
                    isActive
                      ? accent.activeClass
                      : 'bg-[#FAF9F6] shadow-2xs ring-1 ring-stone-200/70 hover:bg-white hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-stone-500">
                    <span className="inline-flex items-center gap-1 truncate">
                      {getChannelIcon(scenario.channel)}
                      <span className="truncate">{scenario.channel}</span>
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 font-semibold ${accent.labelClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${accent.dotClass}`} />
                      {accent.shortTag}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[13px] font-semibold leading-snug text-stone-900 line-clamp-2">
                    {scenario.id}. {shortTitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}

export default DemoScenarioBar;
