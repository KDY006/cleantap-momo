'use client';

import { useEffect, useMemo, useState } from 'react';
import { ElderPhoneView, type ElderPhoneTrigger } from '@/components/elder/ElderPhoneView';
import {
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
  getSupabaseClient,
} from '@/lib/supabase';
import type { FamilySettingsRow, ProtectionLevel } from '@/types';

interface ElderProfile {
  elderName: string;
  companionName: string;
  protectionLevel: ProtectionLevel;
}

const DEFAULT_PROFILE: ElderProfile = {
  elderName: 'Mẹ',
  companionName: 'Minh (Con trai)',
  protectionLevel: 'STRICT',
};

function isProtectionLevel(value: unknown): value is ProtectionLevel {
  return value === 'BASIC' || value === 'STRICT';
}

function mapProfile(
  row: Partial<FamilySettingsRow>,
  fallback: ElderProfile
): ElderProfile {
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
    protectionLevel: isProtectionLevel(row.protection_level)
      ? row.protection_level
      : fallback.protectionLevel,
  };
}

/**
 * Shell toàn màn hình dành riêng cho route `/elder` (bản Mobile Web & bọc Android `.apk` qua Capacitor).
 * - Không có khung điện thoại giả, không có thanh Demo của BGK.
 * - Tự đồng bộ chế độ bảo vệ Realtime từ bảng `family_settings`.
 * - Hỗ trợ nhận đường link trực tiếp từ Android Intent Filter qua query `?url=...`.
 */
export function StandaloneElderApp() {
  const [profile, setProfile] = useState<ElderProfile>(DEFAULT_PROFILE);
  const [intentUrl, setIntentUrl] = useState<string | null>(null);

  // Đọc tham số `?url=` nếu ứng dụng được mở từ Android Intent Filter (`ACTION_VIEW`)
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const incomingUrl = params.get('url')?.trim();
    if (incomingUrl) {
      const timer = window.setTimeout(() => {
        setIntentUrl(incomingUrl);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  // Tải cấu hình bảo vệ ban đầu từ API `/api/v1/settings`
  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const res = await fetch(
          `/api/v1/settings?device_id=${encodeURIComponent(DEFAULT_DEVICE_ID)}`,
          { method: 'GET', cache: 'no-store' }
        );
        if (!active || !res.ok) return;
        const data = (await res.json()) as Partial<FamilySettingsRow>;
        if (!active || !data) return;
        setProfile((prev) => mapProfile(data, prev));
      } catch {
        // Giữ mặc định an toàn nếu ngoại tuyến tạm thời
      }
    };

    void loadSettings();
    return () => {
      active = false;
    };
  }, []);

  // Lắng nghe Realtime cập nhật chế độ bảo vệ từ máy Người đồng hành
  useEffect(() => {
    let active = true;
    let supabaseClient: ReturnType<typeof getSupabaseClient> | null = null;
    let channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null =
      null;

    try {
      supabaseClient = getSupabaseClient();
      channel = supabaseClient
        .channel(`elder-standalone-settings:${DEFAULT_DEVICE_ID}`)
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
            setProfile((prev) => mapProfile(updated, prev));
          }
        )
        .subscribe();
    } catch {
      // Bỏ qua nếu môi trường thiếu Realtime
    }

    return () => {
      active = false;
      if (supabaseClient && channel) {
        void supabaseClient.removeChannel(channel);
      }
    };
  }, []);

  const externalTrigger = useMemo<ElderPhoneTrigger | null>(() => {
    if (!intentUrl) {
      return null;
    }
    return {
      id: 1,
      inputType: 'URL',
      inputValue: intentUrl,
      label: 'Đường link vừa bấm mở',
    };
  }, [intentUrl]);

  return (
    <main className="min-h-dvh w-full bg-[#FAF9F6]">
      <ElderPhoneView
        standalone
        deviceId={DEFAULT_DEVICE_ID}
        elderName={profile.elderName}
        companionName={profile.companionName}
        protectionLevel={profile.protectionLevel}
        externalTrigger={externalTrigger}
      />
    </main>
  );
}

export default StandaloneElderApp;
