'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Camera,
  ExternalLink,
  Globe,
  MessageCircle,
  MessageSquare,
  Newspaper,
  RotateCcw,
  Search,
} from 'lucide-react';
import { primeVietnameseTTS } from '@/components/elder/useVietnameseTTS';
import type { DemoScenario, RiskLevel } from '@/types';
import { DEMO_IMAGE_SCENARIOS, DEMO_SCENARIOS, type DemoImageScenario } from './scenarios';

export interface DemoScenarioBarProps {
  onSelectScenario: (scenario: DemoScenario) => void;
  onSelectImageScenario?: (scenario: DemoImageScenario) => void;
  onReset: () => void;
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
        shortTag: 'Cân nhắc',
      };
    case 'LOW':
    default:
      return {
        dotClass: 'bg-safe-accent',
        labelClass: 'text-safe-dark',
        activeClass: 'bg-safe-soft text-foreground',
        shortTag: 'An toàn',
      };
  }
}

export function DemoScenarioBar({
  onSelectScenario,
  onSelectImageScenario,
  onReset,
  activeScenarioId = null,
  isBusy = false,
}: DemoScenarioBarProps) {
  return (
    <header className="w-full border-b border-border/80 bg-surface">
      <div className="mx-auto max-w-[1200px] px-4 py-3 sm:px-6">
        {/* Hàng 1: Nhận diện thương hiệu với Logo mới + Mở bản Mobile độc lập */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt=""
              width={38}
              height={38}
              priority
              className="h-9.5 w-9.5 shrink-0 rounded-xl object-contain"
            />
            <div className="min-w-0">
              <h1 className="text-[20px] font-bold tracking-tight text-foreground">Chạm An Tâm</h1>
              <p className="text-[13px] text-muted">Bản trình diễn lá chắn gia đình</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/elder" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-safe-soft px-3 text-[13px] font-semibold text-safe-dark transition-colors hover:bg-[#d5ece3]">
              Bản dành cho Bố/Mẹ
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
            <button type="button" onClick={onReset} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-[13px] font-semibold text-safe-dark hover:bg-surface-muted">
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              Làm mới phiên demo
            </button>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-border/60">
          <div aria-label="Kịch bản mẫu" className="flex gap-2 overflow-x-auto px-1 pb-1 pt-1 lg:grid lg:grid-cols-8">
            {DEMO_SCENARIOS.map((scenario) => {
              const accent = getRiskAccent(scenario.expectedRiskLevel);
              const isActive = activeScenarioId === scenario.id;
              const shortTitle = stripChannelPrefix(scenario.label);

              return (
                <button
                  key={scenario.id}
                  type="button"
                  aria-pressed={isActive}
                  disabled={isBusy}
                  onClick={() => {
                    primeVietnameseTTS();
                    onSelectScenario(scenario);
                  }}
                  title={`${scenario.label} — ${scenario.inputValue}\n${scenario.description}`}
                  className={`flex min-h-[60px] w-[9rem] shrink-0 cursor-pointer flex-col justify-between rounded-xl px-2.5 py-2 text-left transition-colors disabled:cursor-wait disabled:opacity-65 lg:w-auto ${
                    isActive
                      ? accent.activeClass
                      : 'bg-background hover:bg-surface-muted'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[12px] font-semibold text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      {getChannelIcon(scenario.channel)}
                      <span className="lg:sr-only">{scenario.channel}</span>
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 font-bold ${accent.labelClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${accent.dotClass}`} />
                      {accent.shortTag}
                    </span>
                  </div>

                  <p className="mt-1 text-[13px] font-semibold leading-snug text-foreground">
                    <span className="tabular-nums">{scenario.id}.</span> {shortTitle}
                  </p>
                </button>
              );
            })}
          </div>

          {onSelectImageScenario ? (
            <div aria-label="Kịch bản Ảnh và Mã QR mẫu" className="mt-2 flex gap-2 overflow-x-auto px-1 pb-1 lg:grid lg:grid-cols-4">
              {DEMO_IMAGE_SCENARIOS.map((item) => {
                const accent = getRiskAccent(item.riskLevel);
                const isActive = activeScenarioId === item.id;
                const shortTitle = stripChannelPrefix(item.label);

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    disabled={isBusy}
                    onClick={() => {
                      primeVietnameseTTS();
                      onSelectImageScenario(item);
                    }}
                    className={`flex min-h-[44px] w-[12.5rem] shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors disabled:cursor-wait disabled:opacity-65 lg:w-auto ${
                      isActive ? accent.activeClass : 'bg-background hover:bg-surface-muted'
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
                      <Camera className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                      <span className="truncate"><span className="tabular-nums">{item.id}.</span> {shortTitle}</span>
                    </span>
                    <span className={`inline-flex shrink-0 items-center gap-1 text-[11.5px] font-bold ${accent.labelClass}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${accent.dotClass}`} />
                      {accent.shortTag}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export default DemoScenarioBar;
