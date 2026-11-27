'use client';

import { useEffect, useMemo, useState } from 'react';
import { ElderPhoneView, type ElderPhoneTrigger } from '@/components/elder/ElderPhoneView';
import {
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
  getSupabaseClient,
} from '@/lib/supabase';
import type { FamilySettingsRow, InputType, ProtectionLevel } from '@/types';

const DEVICE_STORAGE_KEY = 'cleantap_elder_device_id';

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

function extractSharedPayload(params: URLSearchParams): {
  inputType: InputType;
  value: string;
} | null {
  const directUrl = params.get('url')?.trim();
  if (directUrl) {
    return { inputType: 'URL', value: directUrl };
  }

  const sharedText = params.get('text')?.trim() || params.get('title')?.trim();
  if (!sharedText) {
    return null;
  }

  const embeddedHttp = sharedText.match(/https?:\/\/[^\s<>"]+[^\s<>".,;!?)]/i);
  if (embeddedHttp?.[0]) {
    return { inputType: 'URL', value: embeddedHttp[0] };
  }

  return { inputType: 'SEARCH', value: sharedText };
}

/**
 * Shell toàn màn hình dành riêng cho route `/elder` (bản Mobile Web, PWA & Android `.apk` qua Capacitor).
 * - Hỗ trợ nhận đường link trực tiếp từ Android Intent Filter (`?url=...`) và Web Share Target (`?text=...`).
 * - Hỗ trợ liên kết thiết bị gia đình qua `?device_id=...` (lưu `localStorage`, mặc định `demo-elder-device-01`).
 */
export function StandaloneElderApp() {
  const [deviceId, setDeviceId] = useState<string>(DEFAULT_DEVICE_ID);
  const [profile, setProfile] = useState<ElderProfile>(DEFAULT_PROFILE);
  const [incomingPayload, setIncomingPayload] = useState<{
    inputType: InputType;
    value: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const queryDeviceId = params.get('device_id')?.trim();
    const shared = extractSharedPayload(params);

    queueMicrotask(() => {
      if (queryDeviceId) {
        setDeviceId(queryDeviceId);
        try {
          window.localStorage.setItem(DEVICE_STORAGE_KEY, queryDeviceId);
        } catch {
          // Bỏ qua nếu chế độ ẩn danh chặn localStorage
        }
      } else {
        try {
          const saved = window.localStorage.getItem(DEVICE_STORAGE_KEY)?.trim();
          if (saved) {
            setDeviceId(saved);
          }
        } catch {
          // Giữ DEFAULT_DEVICE_ID
        }
      }

      if (shared) {
        setIncomingPayload(shared);
      }
    });
  }, []);

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const res = await fetch(
          `/api/v1/settings?device_id=${encodeURIComponent(deviceId)}`,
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
  }, [deviceId]);

  useEffect(() => {
    let active = true;
    let supabaseClient: ReturnType<typeof getSupabaseClient> | null = null;
    let channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null =
      null;

    try {
      supabaseClient = getSupabaseClient();
      channel = supabaseClient
        .channel(`elder-standalone-settings:${deviceId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: SUPABASE_TABLES.FAMILY_SETTINGS,
            filter: `device_id=eq.${deviceId}`,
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
  }, [deviceId]);

  const externalTrigger = useMemo<ElderPhoneTrigger | null>(() => {
    if (!incomingPayload) {
      return null;
    }
    return {
      id: 1,
      inputType: incomingPayload.inputType,
      inputValue: incomingPayload.value,
      label:
        incomingPayload.inputType === 'URL'
          ? 'Đường link vừa bấm mở'
          : 'Tin nhắn vừa chia sẻ sang Chạm Sạch',
    };
  }, [incomingPayload]);

  return (
    <main className="min-h-dvh w-full bg-background">
      <ElderPhoneView
        standalone
        deviceId={deviceId}
        elderName={profile.elderName}
        companionName={profile.companionName}
        protectionLevel={profile.protectionLevel}
        externalTrigger={externalTrigger}
      />
    </main>
  );
}

export default StandaloneElderApp;
