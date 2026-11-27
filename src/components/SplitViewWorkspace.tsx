'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AlertCircle, Smartphone, Users, X } from 'lucide-react';
import { CompanionDashboard } from '@/components/companion/CompanionDashboard';
import { DemoScenarioBar } from '@/components/demo/DemoScenarioBar';
import {
  ElderPhoneView,
  type ElderPhoneTrigger,
} from '@/components/elder/ElderPhoneView';
import {
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
  getSupabaseClient,
} from '@/lib/supabase';
import type {
  DemoScenario,
  FamilySettingsRow,
  ProtectionLevel,
  UpdateFamilySettingsRequest,
} from '@/types';

type MobileTab = 'elder' | 'companion';

interface FamilyProfileState {
  elderName: string;
  companionName: string;
  pairingCode: string;
  protectionLevel: ProtectionLevel;
}

const DEFAULT_FAMILY_PROFILE: FamilyProfileState = {
  elderName: 'Mẹ',
  companionName: 'Minh (Con trai)',
  pairingCode: '886622',
  protectionLevel: 'STRICT',
};

function isProtectionLevel(value: unknown): value is ProtectionLevel {
  return value === 'BASIC' || value === 'STRICT';
}

function mapSettingsRowToProfile(
  row: Partial<FamilySettingsRow>,
  fallback: FamilyProfileState
): FamilyProfileState {
  return {
    elderName:
      typeof row.elder_name === 'string' && row.elder_name.trim().length > 0
        ? row.elder_name.trim()
        : fallback.elderName,
    companionName:
      typeof row.companion_name === 'string' &&
      row.companion_name.trim().length > 0
        ? row.companion_name.trim()
        : fallback.companionName,
    pairingCode:
      typeof row.pairing_code === 'string' && row.pairing_code.trim().length > 0
        ? row.pairing_code.trim()
        : fallback.pairingCode,
    protectionLevel: isProtectionLevel(row.protection_level)
      ? row.protection_level
      : fallback.protectionLevel,
  };
}

export function SplitViewWorkspace() {
  const [profile, setProfile] = useState<FamilyProfileState>(
    DEFAULT_FAMILY_PROFILE
  );
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [activeScenarioId, setActiveScenarioId] = useState<number | null>(null);
  const [externalTrigger, setExternalTrigger] =
    useState<ElderPhoneTrigger | null>(null);
  const [isElderScanning, setIsElderScanning] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('elder');

  const triggerCounterRef = useRef(0);
  const protectionLevelRef = useRef<ProtectionLevel>(
    DEFAULT_FAMILY_PROFILE.protectionLevel
  );

  useEffect(() => {
    protectionLevelRef.current = profile.protectionLevel;
  }, [profile.protectionLevel]);

  useEffect(() => {
    let active = true;

    const loadInitialSettings = async () => {
      try {
        const res = await fetch(
          `/api/v1/settings?device_id=${encodeURIComponent(DEFAULT_DEVICE_ID)}`,
          {
            method: 'GET',
            cache: 'no-store',
          }
        );

        if (!active || !res.ok) {
          return;
        }

        const data = (await res.json()) as Partial<FamilySettingsRow>;
        if (!active || !data) {
          return;
        }

        setProfile((prev) => mapSettingsRowToProfile(data, prev));
      } catch (err) {
        if (active) {
          console.error('[SplitViewWorkspace] initial settings fetch failed:', err);
        }
      }
    };

    void loadInitialSettings();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let supabaseClient: ReturnType<typeof getSupabaseClient> | null = null;
    let channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null =
      null;

    try {
      supabaseClient = getSupabaseClient();
      channel = supabaseClient
        .channel(`family-settings:${DEFAULT_DEVICE_ID}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: SUPABASE_TABLES.FAMILY_SETTINGS,
            filter: `device_id=eq.${DEFAULT_DEVICE_ID}`,
          },
          (payload) => {
            if (!active) return;
            const updated = payload.new as Partial<FamilySettingsRow> | null;
            if (!updated) return;
            setProfile((prev) => mapSettingsRowToProfile(updated, prev));
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: SUPABASE_TABLES.FAMILY_SETTINGS,
            filter: `device_id=eq.${DEFAULT_DEVICE_ID}`,
          },
          (payload) => {
            if (!active) return;
            const inserted = payload.new as Partial<FamilySettingsRow> | null;
            if (!inserted) return;
            setProfile((prev) => mapSettingsRowToProfile(inserted, prev));
          }
        )
        .subscribe();
    } catch (err) {
      console.error('[SplitViewWorkspace] Realtime settings subscription failed:', err);
    }

    return () => {
      active = false;
      if (supabaseClient && channel) {
        void supabaseClient.removeChannel(channel);
      }
    };
  }, []);

  const handleProtectionLevelChange = useCallback(
    async (nextLevel: ProtectionLevel) => {
      const previousLevel = protectionLevelRef.current;
      if (nextLevel === previousLevel) {
        return;
      }

      setSettingsError(null);
      protectionLevelRef.current = nextLevel;
      setProfile((prev) => ({ ...prev, protectionLevel: nextLevel }));

      try {
        const payload: UpdateFamilySettingsRequest = {
          device_id: DEFAULT_DEVICE_ID,
          protection_level: nextLevel,
        };

        const res = await fetch('/api/v1/settings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const updated = (await res.json()) as Partial<FamilySettingsRow>;
        setProfile((prev) => mapSettingsRowToProfile(updated, prev));
      } catch (err) {
        console.error('[SplitViewWorkspace] PATCH /api/v1/settings failed:', err);
        protectionLevelRef.current = previousLevel;
        setProfile((prev) => ({ ...prev, protectionLevel: previousLevel }));
        setSettingsError(
          'Không thể cập nhật chế độ bảo vệ lúc này. Hệ thống đã giữ nguyên chế độ trước đó.'
        );
      }
    },
    []
  );

  const handleSelectScenario = useCallback((scenario: DemoScenario) => {
    triggerCounterRef.current += 1;
    setActiveScenarioId(scenario.id);
    setExternalTrigger({
      id: triggerCounterRef.current,
      inputType: scenario.inputType,
      inputValue: scenario.inputValue,
      label: scenario.label,
    });
    setMobileTab('elder');
  }, []);

  const handleScanningChange = useCallback((isScanning: boolean) => {
    setIsElderScanning(isScanning);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Thanh kịch bản dùng thử nhanh ở phía trên */}
      <div className="relative z-20">
        <DemoScenarioBar
          onSelectScenario={handleSelectScenario}
          activeScenarioId={activeScenarioId}
          isBusy={isElderScanning}
        />
      </div>

      {/* Khu vực nội dung Split-View 2 vai trò */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-6 sm:px-6 lg:py-7">
        {settingsError ? (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-[14px] font-semibold text-warn-dark"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{settingsError}</span>
            </span>
            <button
              type="button"
              onClick={() => setSettingsError(null)}
              aria-label="Đóng thông báo lỗi"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-warn-dark transition-colors hover:bg-surface/70"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Thanh chuyển vai trò cho màn hình di động / tablet (< lg) */}
        <div className="sticky top-2 z-20 mb-5 lg:hidden">
          <div
            role="tablist"
            aria-label="Chọn giao diện vai trò"
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                event.preventDefault();
                setMobileTab((prev) => (prev === 'elder' ? 'companion' : 'elder'));
              }
            }}
            className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface p-1.5 shadow-sm"
          >
            <button
              type="button"
              role="tab"
              id="tab-elder-view"
              aria-selected={mobileTab === 'elder'}
              aria-controls="panel-elder-view"
              onClick={() => setMobileTab('elder')}
              className={`flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-[15px] font-bold transition-colors ${
                mobileTab === 'elder'
                  ? 'bg-safe text-white'
                  : 'text-muted hover:bg-surface-muted'
              }`}
            >
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Máy Bố/Mẹ</span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-companion-view"
              aria-selected={mobileTab === 'companion'}
              aria-controls="panel-companion-view"
              onClick={() => setMobileTab('companion')}
              className={`flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-[15px] font-bold transition-colors ${
                mobileTab === 'companion'
                  ? 'bg-safe text-white'
                  : 'text-muted hover:bg-surface-muted'
              }`}
            >
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Máy Người đồng hành</span>
            </button>
          </div>
        </div>

        {/* Lưới 2 cột thoáng trên Desktop */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-[412px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Cột trái: Máy Bố/Mẹ (App Chạm Sạch) */}
          <div
            id="panel-elder-view"
            role="tabpanel"
            aria-labelledby="tab-elder-view"
            className={
              mobileTab === 'elder'
                ? 'flex flex-col items-center'
                : 'hidden lg:flex lg:flex-col lg:items-center'
            }
          >
            <div className="mb-3 hidden w-full max-w-[400px] items-center justify-between px-1 lg:flex">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
                <h2 className="whitespace-nowrap text-[15px] font-bold text-foreground">
                  Máy Bố/Mẹ (App Chạm Sạch)
                </h2>
              </div>
              <span className="text-[13px] font-medium text-muted">
                Cổng kiểm soát link
              </span>
            </div>

            <div className="flex w-full justify-center">
              <ElderPhoneView
                deviceId={DEFAULT_DEVICE_ID}
                elderName={profile.elderName}
                companionName={profile.companionName}
                protectionLevel={profile.protectionLevel}
                externalTrigger={externalTrigger}
                onScanningChange={handleScanningChange}
              />
            </div>
          </div>

          {/* Cột phải: Máy Người đồng hành */}
          <div
            id="panel-companion-view"
            role="tabpanel"
            aria-labelledby="tab-companion-view"
            className={mobileTab === 'companion' ? 'min-w-0' : 'hidden min-w-0 lg:block'}
          >
            <div className="mb-3 hidden items-center justify-between px-1 lg:flex">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
                <h2 className="whitespace-nowrap text-[15px] font-bold text-foreground">
                  Máy Người đồng hành
                </h2>
              </div>
              <span className="text-[13px] font-semibold text-muted">
                Đồng hành cùng {profile.elderName} • {profile.companionName}
              </span>
            </div>

            <CompanionDashboard
              deviceId={DEFAULT_DEVICE_ID}
              elderName={profile.elderName}
              companionName={profile.companionName}
              pairingCode={profile.pairingCode}
              protectionLevel={profile.protectionLevel}
              onProtectionLevelChange={handleProtectionLevelChange}
            />
          </div>
        </div>
      </main>

      {/* Chân trang tối giản */}
      <footer className="mt-auto border-t border-border/70 bg-surface">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px] text-muted sm:px-6">
          <span className="inline-flex items-center gap-2 font-semibold text-foreground">
            <Image
              src="/logo.png"
              alt=""
              width={22}
              height={22}
              className="h-5.5 w-5.5 rounded-md object-contain"
            />
            Chạm Sạch (CleanTap)
          </span>
          <span>
            Privacy by Design — Không lưu lịch sử đọc tin thường ngày của bố mẹ
          </span>
        </div>
      </footer>
    </div>
  );
}

export default SplitViewWorkspace;
