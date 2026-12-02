'use client';

import { useEffect, useRef, useState } from 'react';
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
  const [externalTrigger, setExternalTrigger] = useState<ElderPhoneTrigger | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [readyDevice, setReadyDevice] = useState<string | null>(null);
  const triggerCounter = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const queryDeviceId = params.get('device_id')?.trim();
    let active = true;
    const receiveSharedPayload = () => {
      const currentUrl = new URL(window.location.href);
      const shared = extractSharedPayload(new URLSearchParams(currentUrl.hash.slice(1))) ||
        extractSharedPayload(currentUrl.searchParams);
      if (!shared) return;
      currentUrl.hash = '';
      for (const key of ['url', 'text', 'title']) currentUrl.searchParams.delete(key);
      window.history.replaceState(window.history.state, '', currentUrl);
      setExternalTrigger({
        id: ++triggerCounter.current,
        inputType: shared.inputType,
        inputValue: shared.value,
        label: shared.inputType === 'URL' ? 'Đường link vừa chia sẻ' : 'Tin nhắn vừa chia sẻ',
      });
    };

    queueMicrotask(() => {
      if (!active) return;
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

      receiveSharedPayload();
      setInitialized(true);
    });
    window.addEventListener('hashchange', receiveSharedPayload);
    return () => {
      active = false;
      window.removeEventListener('hashchange', receiveSharedPayload);
    };
  }, []);

  useEffect(() => {
    if (!initialized) return;
    let active = true;

    const loadSettings = async () => {
      try {
        const res = await fetch(
          `/api/v1/settings?device_id=${encodeURIComponent(deviceId)}`,
          { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(5000) }
        );
        if (!active || !res.ok) return;
        const data = (await res.json()) as Partial<FamilySettingsRow>;
        if (!active || !data) return;
        setProfile((prev) => mapProfile(data, prev));
      } catch {
        // Giữ mặc định an toàn nếu ngoại tuyến tạm thời
      } finally {
        if (active) setReadyDevice(deviceId);
      }
    };

    void loadSettings();
    return () => {
      active = false;
    };
  }, [deviceId, initialized]);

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

  return (
    <main className="min-h-dvh w-full bg-background">
      <ElderPhoneView
        standalone
        deviceId={deviceId}
        elderName={profile.elderName}
        companionName={profile.companionName}
        protectionLevel={profile.protectionLevel}
        externalTrigger={readyDevice === deviceId ? externalTrigger : null}
      />
    </main>
  );
}

export default StandaloneElderApp;
