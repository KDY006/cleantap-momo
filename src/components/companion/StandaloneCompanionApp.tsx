'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Handshake, LockKeyhole } from 'lucide-react';
import { CompanionDashboard } from '@/components/companion/CompanionDashboard';
import { familyRequest, FamilyRequestError, messageFor, useVisiblePolling } from '@/components/family-client';
import type { ResolvableAlertStatus } from './AlertCard';
import type { AlertRow, CompanionAlertsResponse, CompanionResolveResponse, FamilyProfile, UpdateFamilySettingsRequest } from '@/types';

function removeInvitation() {
  const url = new URL(window.location.href);
  url.hash = '';
  window.history.replaceState(window.history.state, '', url);
}

export function StandaloneCompanionApp() {
  const [invitation, setInvitation] = useState<string | null>(null);
  const [profile, setProfile] = useState<FamilyProfile | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [ready, setReady] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [newAlertId, setNewAlertId] = useState<string | null>(null);
  const loadedAlerts = useRef(new Set<string>());
  const loadedOnce = useRef(false);
  const revision = useRef(0);
  const pendingAction = useRef(0);

  useEffect(() => {
    const read = () => {
      const token = new URLSearchParams(window.location.hash.slice(1)).get('invite');
      if (token) {
        setInvitation(token);
        setJoinError('');
      }
    };
    queueMicrotask(read);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (pendingAction.current) return;
    const lastRevision = revision.current;
    try {
      const next = await familyRequest<CompanionAlertsResponse>('companion/alerts', { signal });
      if (signal?.aborted || revision.current !== lastRevision || pendingAction.current) return;
      if (loadedOnce.current) {
        const fresh = next.alerts.find((alert) => !loadedAlerts.current.has(alert.id) && alert.status === 'PENDING');
        if (fresh) setNewAlertId(fresh.id);
      }
      loadedOnce.current = true;
      loadedAlerts.current = new Set(next.alerts.map(({ id }) => id));
      setAlerts(next.alerts);
      setProfile(next.settings);
      setConnectionError('');
    } catch (error) {
      if (signal?.aborted || revision.current !== lastRevision || pendingAction.current) return;
      if (error instanceof FamilyRequestError && [401, 403].includes(error.status)) {
        loadedOnce.current = false;
        loadedAlerts.current.clear();
        setAlerts([]);
        setNewAlertId(null);
        setProfile(null);
        setConnectionError('');
      } else {
        setConnectionError(messageFor(error, 'Mất kết nối. Đang chờ thử lại.'));
      }
    } finally {
      if (!signal?.aborted) setReady(true);
    }
  }, []);
  useVisiblePolling(load);

  const join = async () => {
    if (!invitation || joinBusy) return;
    setJoinBusy(true);
    setJoinError('');
    revision.current += 1;
    pendingAction.current += 1;
    try {
      const next = await familyRequest<FamilyProfile>('family-session/join', {
        method: 'POST', body: JSON.stringify({ invite: invitation }),
      });
      removeInvitation();
      setInvitation(null);
      setProfile(next);
      setConnectionError('');
    } catch (error) {
      if (error instanceof FamilyRequestError && [400, 410].includes(error.status)) {
        removeInvitation();
        setInvitation(null);
      }
      setJoinError(messageFor(error, 'Chưa thể kết nối. Bạn thử lại nhé.'));
    } finally {
      pendingAction.current -= 1;
      revision.current += 1;
      setJoinBusy(false);
      if (!window.location.hash) void load();
    }
  };

  const changeSettings = async (settings: UpdateFamilySettingsRequest) => {
    pendingAction.current += 1;
    revision.current += 1;
    try {
      setProfile(await familyRequest<FamilyProfile>('settings', { method: 'PATCH', body: JSON.stringify(settings) }));
    } finally {
      pendingAction.current -= 1;
      revision.current += 1;
      void load();
    }
  };

  const resolve = async (id: string, status: ResolvableAlertStatus) => {
    pendingAction.current += 1;
    revision.current += 1;
    try {
      const result = await familyRequest<CompanionResolveResponse>('companion/resolve', {
        method: 'POST', body: JSON.stringify({ alert_id: id, status }),
      });
      setAlerts((previous) => previous.map((alert) => alert.id === id ? result.alert : alert));
    } finally {
      pendingAction.current -= 1;
      revision.current += 1;
      void load();
    }
  };

  if (profile && !invitation) return (
    <main className="min-h-dvh bg-background">
      <CompanionDashboard
        key={profile.expires_at}
        sessionKey={profile.expires_at}
        elderName={profile.elder_name}
        companionName={profile.companion_name}
        protectionLevel={profile.protection_level}
        alerts={alerts}
        newAlertId={newAlertId}
        onProtectionLevelChange={(protection_level) => changeSettings({ protection_level })}
        onResolveAlert={resolve}
        onSaveNames={changeSettings}
        connectionError={connectionError}
        onRefresh={() => load()}
      />
    </main>
  );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <Image src="/logo.png" alt="" width={48} height={48} className="mb-4 rounded-xl" priority />
      <h1 className="text-2xl font-bold text-safe-dark">{invitation ? 'Kết nối với Bố/Mẹ' : 'Người đồng hành'}</h1>
      {invitation ? (
        <>
          <p className="mt-3 text-[17px] leading-relaxed text-muted">Khi đồng ý, bạn có thể nhận cảnh báo nguy hiểm, xem nội dung được gửi nhờ và phản hồi cho Bố/Mẹ trong phiên bảo vệ này.</p>
          <button type="button" onClick={() => void join()} disabled={joinBusy} className="mt-5 inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-xl bg-safe px-4 py-2 text-[17px] font-bold text-white disabled:opacity-65">
            <Handshake aria-hidden="true" className="h-5 w-5" /> {joinBusy ? 'Đang kết nối…' : 'Đồng ý kết nối'}
          </button>
        </>
      ) : (
        <p className="mt-3 text-[17px] leading-relaxed text-muted">
          {ready ? 'Mở link mời mới nhất từ ứng dụng Chạm An Tâm trên máy Bố/Mẹ để kết nối.' : 'Đang kiểm tra phiên kết nối…'}
        </p>
      )}
      {joinError || connectionError ? <p role="alert" className="mt-3 rounded-xl bg-warn-soft px-4 py-3 text-[16px] text-warn-dark">{joinError || connectionError}</p> : null}
      {invitation && profile ? (
        <button
          type="button"
          onClick={() => {
            removeInvitation();
            setInvitation(null);
            setJoinError('');
          }}
          className="mt-3 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 text-[16px] font-semibold text-foreground hover:bg-surface-muted"
        >
          Quay lại phiên hiện tại
        </button>
      ) : null}
      <p className="mt-6 flex items-start gap-2 text-[14px] text-muted"><LockKeyhole aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-safe" /> Bạn chỉ thấy cảnh báo và nội dung được gửi nhờ xem.</p>
    </main>
  );
}
