'use client';

import { useCallback, useRef, useState } from 'react';
import { ArrowLeftRight, Smartphone, Users } from 'lucide-react';
import { CompanionDashboard } from '@/components/companion/CompanionDashboard';
import { DemoScenarioBar } from '@/components/demo/DemoScenarioBar';
import type { DemoImageScenario } from '@/components/demo/scenarios';
import { ElderPhoneView, type ElderPhoneTrigger } from '@/components/elder/ElderPhoneView';
import type { AlertRow, AlertStatus, DemoScenario, ProtectionLevel } from '@/types';

const roles = [
  { id: 'elder', label: 'Máy Bố/Mẹ', icon: Smartphone },
  { id: 'companion', label: 'Máy người đồng hành', icon: Users },
] as const;

type MobileTab = (typeof roles)[number]['id'];

export function SplitViewWorkspace() {
  const [protectionLevel, setProtectionLevel] = useState<ProtectionLevel>('STRICT');
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [session, setSession] = useState(0);
  const [activeScenarioId, setActiveScenarioId] = useState<number | null>(null);
  const [externalTrigger, setExternalTrigger] = useState<ElderPhoneTrigger | null>(null);
  const [isElderScanning, setIsElderScanning] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('elder');
  const triggerCounter = useRef(0);

  const handleSelectScenario = (scenario: DemoScenario) => {
    setActiveScenarioId(scenario.id);
    setExternalTrigger({
      id: ++triggerCounter.current,
      inputType: scenario.inputType,
      inputValue: scenario.inputValue,
      label: scenario.label,
    });
    setMobileTab('elder');
  };

  const handleSelectImageScenario = (scenario: DemoImageScenario) => {
    setActiveScenarioId(scenario.id);
    setExternalTrigger({
      id: ++triggerCounter.current,
      inputType: 'IMAGE',
      inputValue: scenario.imageSrc,
      label: scenario.label,
    });
    setMobileTab('elder');
  };

  const receiveAlert = useCallback((alert: AlertRow) => {
    setAlerts((previous) => [alert, ...previous]);
  }, []);

  const resolveAlert = useCallback((id: string, status: AlertStatus) => {
    setAlerts((previous) => previous.map((alert) => alert.id === id ? { ...alert, status } : alert));
  }, []);

  const resetDemo = () => {
    setSession((previous) => previous + 1);
    setAlerts([]);
    setProtectionLevel('STRICT');
    setActiveScenarioId(null);
    setExternalTrigger(null);
    setIsElderScanning(false);
    setMobileTab('elder');
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a href="#demo-phones" className="sr-only z-50 rounded-xl bg-surface p-3 focus:not-sr-only focus:absolute focus:left-3 focus:top-3">Đến màn hình demo</a>
      <DemoScenarioBar
        onSelectScenario={handleSelectScenario}
        onSelectImageScenario={handleSelectImageScenario}
        onReset={resetDemo}
        activeScenarioId={activeScenarioId}
        isBusy={isElderScanning}
      />
      <main id="demo-phones" className="mx-auto w-full max-w-[1130px] px-4 pb-10 pt-5 sm:px-8 lg:pt-7" tabIndex={-1}>
        <div className="sticky top-2 z-20 mx-auto mb-5 max-w-[400px] lg:hidden">
          <div role="tablist" aria-label="Chọn màn hình điện thoại" className="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1 shadow-sm">
            {roles.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                tabIndex={mobileTab === id ? 0 : -1}
                aria-selected={mobileTab === id}
                aria-controls={`panel-${id}`}
                onClick={() => setMobileTab(id)}
                onKeyDown={(event) => {
                  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const next = event.key === 'Home' ? 'elder' : event.key === 'End' ? 'companion' : id === 'elder' ? 'companion' : 'elder';
                  setMobileTab(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
                className={`relative flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-bold ${mobileTab === id ? 'bg-safe text-white' : 'text-muted hover:bg-surface-muted'}`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
                {id === 'companion' && alerts.some((alert) => alert.status === 'PENDING') ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-warn" aria-label="Có cảnh báo cần xử lý" />
                ) : null}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 items-start justify-center gap-4 lg:grid-cols-[minmax(0,400px)_104px_minmax(0,400px)] lg:gap-6">
          <div id="panel-elder" role="tabpanel" aria-label="Máy Bố/Mẹ" className={mobileTab === 'elder' ? 'w-full min-w-0' : 'hidden w-full min-w-0 lg:block'}>
            <h2 className="mb-3 hidden text-center text-[15px] font-bold lg:block">Máy Bố/Mẹ</h2>
            <ElderPhoneView
              key={session}
              protectionLevel={protectionLevel}
              externalTrigger={externalTrigger}
              onScanningChange={setIsElderScanning}
              demoAlerts={alerts}
              onDemoAlert={receiveAlert}
            />
          </div>

          <div className="mt-[188px] hidden flex-col items-center gap-2 text-center text-[12px] font-semibold leading-snug text-safe-dark lg:flex">
            <div className="flex w-full items-center gap-1.5">
              <span className="h-px flex-1 bg-safe/35" />
              <ArrowLeftRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="h-px flex-1 bg-safe/35" />
            </div>
            Đồng bộ trong phiên demo
          </div>

          <div id="panel-companion" role="tabpanel" aria-label="Máy người đồng hành" className={mobileTab === 'companion' ? 'w-full min-w-0' : 'hidden w-full min-w-0 lg:block'}>
            <h2 className="mb-3 hidden text-center text-[15px] font-bold lg:block">Máy người đồng hành</h2>
            <CompanionDashboard
              key={session}
              protectionLevel={protectionLevel}
              onProtectionLevelChange={setProtectionLevel}
              demoAlerts={alerts}
              onResolveDemoAlert={resolveAlert}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
