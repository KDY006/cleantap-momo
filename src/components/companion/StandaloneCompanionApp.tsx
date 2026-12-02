'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CompanionDashboard } from '@/components/companion/CompanionDashboard';
import {
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
  getSupabaseClient,
} from '@/lib/supabase';
import type {
  FamilySettingsRow,
  ProtectionLevel,
  UpdateFamilySettingsRequest,
} from '@/types';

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

export function StandaloneCompanionApp() {
  const [profile, setProfile] = useState<FamilyProfileState>(
    DEFAULT_FAMILY_PROFILE
  );
  const [settingsError, setSettingsError] = useState<string | null>(null);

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

  return (
    <main className="min-h-dvh bg-background">
      {settingsError ? (
        <p role="alert" className="mx-auto max-w-md bg-warn-soft px-4 py-3 text-[14px] font-semibold text-warn-dark">{settingsError}</p>
      ) : null}
      <CompanionDashboard
        deviceId={DEFAULT_DEVICE_ID}
        elderName={profile.elderName}
        companionName={profile.companionName}
        pairingCode={profile.pairingCode}
        protectionLevel={profile.protectionLevel}
        onProtectionLevelChange={handleProtectionLevelChange}
        onProfileSaved={(row) => setProfile((previous) => mapSettingsRowToProfile(row, previous))}
      />
    </main>
  );
}
