'use client';

import type { ReactNode } from 'react';
import {
  Globe,
  Loader2,
  MessageCircle,
  MessageSquare,
  Newspaper,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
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
      return <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'SMS':
      return <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'Facebook':
      return <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'Tin tức':
      return <Newspaper className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'Tìm kiếm':
    default:
      return <Search className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

function stripChannelPrefix(label: string): string {
  return label.replace(/^\[[^\]]+\]\s*/, '');
}

function getRiskVisuals(riskLevel: RiskLevel): {
  badgeClass: string;
  cardBorderClass: string;
  activeRingClass: string;
  riskText: string;
} {
  switch (riskLevel) {
    case 'HIGH':
      return {
        badgeClass: 'bg-warn text-white',
        cardBorderClass:
          'border-warn/35 bg-[#FFF9F5] hover:border-warn hover:bg-warn-soft/70',
        activeRingClass: 'border-warn bg-warn-soft/80 ring-2 ring-warn/50',
        riskText: 'Nguy hiểm cao',
      };
    case 'MEDIUM':
      return {
        badgeClass: 'bg-warn-soft text-warn-dark border border-warn/30',
        cardBorderClass:
          'border-warn/25 bg-surface hover:border-warn/60 hover:bg-warn-soft/45',
        activeRingClass: 'border-warn bg-warn-soft/60 ring-2 ring-warn/40',
        riskText: 'Trung bình',
      };
    case 'LOW':
    default:
      return {
        badgeClass: 'bg-safe-soft text-safe-dark border border-safe/30',
        cardBorderClass:
          'border-safe/30 bg-[#F4FCFB] hover:border-safe hover:bg-safe-soft/60',
        activeRingClass: 'border-safe bg-safe-soft/80 ring-2 ring-safe/45',
        riskText: 'An toàn',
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
    <header className="w-full border-b border-border bg-surface shadow-xs">
      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        {/* Hàng trên: Thương hiệu + Chuyển đổi chế độ bảo vệ */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-safe text-white shadow-xs">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[21px] font-bold tracking-tight text-foreground">
                    Chạm Sạch
                  </span>
                  <span className="rounded-full bg-safe-soft px-2.5 py-0.5 text-[14px] font-semibold text-safe-dark">
                    CleanTap
                  </span>
                  <span className="hidden rounded-full border border-border bg-background px-2.5 py-0.5 text-[13px] font-medium text-[#57534E] sm:inline-block">
                    MoMo Hackathon • Trải nghiệm 2 vai trò
                  </span>
                </div>
                <p className="text-[14px] text-[#57534E]">
                  Lá chắn mở link an toàn &amp; Người đồng hành tin cậy cho người lớn tuổi
                </p>
              </div>
            </div>
          </div>

          {/* Bộ chuyển đổi chế độ Cơ bản / Nghiêm ngặt */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex items-center gap-1.5 text-[15px] font-semibold text-[#44403C]">
              <Shield className="h-4 w-4 text-safe-dark" aria-hidden="true" />
              Chế độ bảo vệ:
            </span>
            <div
              role="group"
              aria-label="Chọn chế độ bảo vệ"
              className="inline-flex rounded-2xl border border-border bg-background p-1"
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
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[15px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
                  protectionLevel === 'BASIC'
                    ? 'bg-safe text-white shadow-xs'
                    : 'text-[#44403C] hover:bg-surface'
                }`}
              >
                {isUpdatingProtection && protectionLevel !== 'BASIC' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Cơ bản</span>
                <span
                  className={`hidden text-[12px] font-medium sm:inline ${
                    protectionLevel === 'BASIC' ? 'text-white/90' : 'text-[#78716C]'
                  }`}
                >
                  (BASIC)
                </span>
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
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[15px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
                  protectionLevel === 'STRICT'
                    ? 'bg-safe text-white shadow-xs'
                    : 'text-[#44403C] hover:bg-surface'
                }`}
              >
                {isUpdatingProtection && protectionLevel !== 'STRICT' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Nghiêm ngặt</span>
                <span
                  className={`hidden text-[12px] font-medium sm:inline ${
                    protectionLevel === 'STRICT' ? 'text-white/90' : 'text-[#78716C]'
                  }`}
                >
                  (STRICT)
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Hàng dưới: Tiêu đề + 7 nút kịch bản dùng thử nhanh */}
        <div className="mt-4 border-t border-border/80 pt-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[16px] font-bold text-foreground">
              <Sparkles className="h-4 w-4 text-safe" aria-hidden="true" />
              <span>Kịch bản dùng thử nhanh cho Giám khảo (7 tình huống)</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[#57534E]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-warn" />
                Nguy hiểm cao (Chặn &amp; báo công khai)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-warn bg-warn-soft" />
                Trung bình (Bác chọn nhờ con)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-safe" />
                An toàn (Riêng tư tuyệt đối)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {DEMO_SCENARIOS.map((scenario) => {
              const visuals = getRiskVisuals(scenario.expectedRiskLevel);
              const isActive = activeScenarioId === scenario.id;
              const shortTitle = stripChannelPrefix(scenario.label);

              return (
                <button
                  key={scenario.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectScenario(scenario)}
                  title={`${scenario.label} — ${scenario.inputValue}\n${scenario.description}`}
                  className={`group flex min-h-[76px] flex-col justify-between rounded-2xl border p-2.5 text-left transition-colors cursor-pointer disabled:cursor-wait disabled:opacity-75 ${
                    isActive ? visuals.activeRingClass : visuals.cardBorderClass
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-0.5 text-[12px] font-semibold text-[#44403C] border border-border/80">
                      {getChannelIcon(scenario.channel)}
                      <span>{scenario.channel}</span>
                    </span>

                    <span
                      className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-bold ${visuals.badgeClass}`}
                    >
                      {scenario.expectedRiskLevel === 'HIGH'
                        ? `Cao ${scenario.expectedRiskScore}`
                        : scenario.expectedRiskLevel === 'MEDIUM'
                          ? `TB ${scenario.expectedRiskScore}`
                          : `Sạch ${scenario.expectedRiskScore}`}
                    </span>
                  </div>

                  <div className="mt-2">
                    <p className="text-[14px] font-bold leading-snug text-foreground line-clamp-2">
                      {scenario.id}. {shortTitle}
                    </p>
                  </div>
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
