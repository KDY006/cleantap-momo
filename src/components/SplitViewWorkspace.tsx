'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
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
  const [isUpdatingProtection, setIsUpdatingProtection] = useState(false);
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

  // 1. Tải cấu hình gia đình ban đầu từ GET /api/v1/settings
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

  // 2. Đồng bộ chế độ bảo vệ theo thời gian thực qua Supabase Realtime trên family_settings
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

  // 3. Đổi chế độ bảo vệ (Optimistic UI + PATCH /api/v1/settings + hoàn tác nếu lỗi)
  const handleProtectionLevelChange = useCallback(
    async (nextLevel: ProtectionLevel) => {
      const previousLevel = protectionLevelRef.current;
      if (nextLevel === previousLevel) {
        return;
      }

      setSettingsError(null);
      setIsUpdatingProtection(true);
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
      } finally {
        setIsUpdatingProtection(false);
      }
    },
    []
  );

  // 4. Kích hoạt kịch bản dùng thử nhanh — dùng monotonic counter để bấm lặp lại luôn chạy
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
    <div className="flex min-h-screen flex-col bg-[#F5F5F4] text-foreground">
      {/* Thanh kịch bản dùng thử nhanh & chuyển chế độ bảo vệ ở phía trên */}
      <div className="relative z-20">
        <DemoScenarioBar
          protectionLevel={profile.protectionLevel}
          onProtectionLevelChange={handleProtectionLevelChange}
          onSelectScenario={handleSelectScenario}
          activeScenarioId={activeScenarioId}
          isUpdatingProtection={isUpdatingProtection}
          isBusy={isElderScanning}
        />
      </div>

      {/* Khu vực nội dung Split-View 2 vai trò */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-6 sm:px-6 lg:py-7">
        {/* Thông báo lỗi nhẹ nếu cập nhật cài đặt bảo vệ thất bại */}
        {settingsError ? (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-[14px] font-medium text-warn-dark shadow-sm"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{settingsError}</span>
            </span>
            <button
              type="button"
              onClick={() => setSettingsError(null)}
              aria-label="Đóng thông báo lỗi"
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-warn-dark transition-colors hover:bg-white/60"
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
            className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white/95 p-1.5 shadow-sm backdrop-blur-xs"
          >
            <button
              type="button"
              role="tab"
              id="tab-elder-view"
              aria-selected={mobileTab === 'elder'}
              aria-controls="panel-elder-view"
              onClick={() => setMobileTab('elder')}
              className={`flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-[14px] font-semibold transition-all ${
                mobileTab === 'elder'
                  ? 'bg-safe text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100'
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
              className={`flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-[14px] font-semibold transition-all ${
                mobileTab === 'companion'
                  ? 'bg-safe text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Máy Người đồng hành</span>
            </button>
          </div>
        </div>

        {/* Lưới 2 cột thoáng trên Desktop */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-[412px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Cột trái: Máy Bố/Mẹ (App CleanTap) */}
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
                <Smartphone className="h-4 w-4 text-safe-dark shrink-0" aria-hidden="true" />
                <h2 className="text-[15px] font-bold text-stone-800 whitespace-nowrap">
                  Máy Bố/Mẹ (App CleanTap)
                </h2>
              </div>

              <Link
                href="/elder"
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-medium text-stone-600 shadow-2xs transition-colors hover:text-safe-dark"
                title="Mở giao diện tràn màn hình cho bản Mobile / Android APK"
              >
                <span>Bản Mobile</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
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
                <Users className="h-4 w-4 text-safe-dark shrink-0" aria-hidden="true" />
                <h2 className="text-[15px] font-bold text-stone-800 whitespace-nowrap">
                  Máy Người đồng hành
                </h2>
              </div>
              <span className="text-[12px] font-medium text-stone-500">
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
      <footer className="mt-auto bg-white/80">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px] text-stone-500 sm:px-6">
          <span className="inline-flex items-center gap-1.5 font-medium text-stone-700">
            <ShieldCheck className="h-4 w-4 text-safe" aria-hidden="true" />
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
