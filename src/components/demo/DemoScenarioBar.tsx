'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ExternalLink,
  Globe,
  MessageCircle,
  MessageSquare,
  Newspaper,
  Search,
} from 'lucide-react';
import type { DemoScenario, RiskLevel } from '@/types';
import { DEMO_SCENARIOS } from './scenarios';

export interface DemoScenarioBarProps {
  onSelectScenario: (scenario: DemoScenario) => void;
  activeScenarioId?: number | null;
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
        activeClass: 'bg-warn-soft text-foreground',
        shortTag: 'Chặn',
      };
    case 'MEDIUM':
      return {
        dotClass: 'bg-[#B45309]',
        labelClass: 'text-[#78350F]',
        activeClass: 'bg-[#FEF3C7] text-foreground',
        shortTag: 'Hỏi con',
      };
    case 'LOW':
    default:
      return {
        dotClass: 'bg-safe-accent',
        labelClass: 'text-safe-dark',
        activeClass: 'bg-safe-soft text-foreground',
        shortTag: 'Sạch',
      };
  }
}

export function DemoScenarioBar({
  onSelectScenario,
  activeScenarioId = null,
  isBusy = false,
}: DemoScenarioBarProps) {
  return (
    <header className="w-full border-b border-border/80 bg-surface">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        {/* Hàng 1: Nhận diện thương hiệu với Logo mới + Mở bản Mobile độc lập */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="Logo Chạm Sạch"
              width={38}
              height={38}
              priority
              className="h-9.5 w-9.5 shrink-0 rounded-xl object-contain"
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-[18px] font-bold tracking-tight text-foreground">
                  Chạm Sạch
                </span>
                <span className="text-[13px] font-semibold text-safe-dark">
                  CleanTap Demo
                </span>
              </div>
              <p className="text-[13px] text-muted">
                Cổng kiểm soát mở link an toàn &amp; Người đồng hành thời gian thực
              </p>
            </div>
          </div>

          <Link
            href="/elder"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-safe-soft px-3.5 py-1.5 text-[13px] font-semibold text-safe-dark transition-colors hover:bg-[#d5ece3]"
          >
            <span>Mở bản Mobile (/elder)</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {/* Hàng 2: 7 kịch bản dùng thử nhanh tinh gọn, không lồng khung */}
        <div className="mt-3 pt-2.5 border-t border-border/60">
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
                  className={`flex min-h-[60px] cursor-pointer flex-col justify-between rounded-2xl px-3 py-2 text-left transition-colors disabled:cursor-wait disabled:opacity-65 ${
                    isActive
                      ? accent.activeClass
                      : 'bg-background hover:bg-surface-muted'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[12px] font-semibold text-muted">
                    <span className="inline-flex items-center gap-1 truncate">
                      {getChannelIcon(scenario.channel)}
                      <span className="truncate">{scenario.channel}</span>
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 font-bold ${accent.labelClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${accent.dotClass}`} />
                      {accent.shortTag}
                    </span>
                  </div>

                  <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">
                    <span className="tabular-nums">{scenario.id}.</span> {shortTitle}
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
