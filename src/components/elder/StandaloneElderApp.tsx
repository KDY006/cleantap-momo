'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, Users, X } from 'lucide-react';
import { detectSmartInput, ElderPhoneView, type ElderPhoneTrigger } from '@/components/elder/ElderPhoneView';
import { familyRequest, FamilyRequestError, messageFor, useVisiblePolling } from '@/components/family-client';
import type { ElderAlertsResponse, ElderRecentAlert, FamilyProfile, FamilyRole } from '@/types';

interface Invitation {
  path: string;
  expires_at: string;
}

export function StandaloneElderApp() {
  const [profile, setProfile] = useState<FamilyProfile | null>(null);
  const [recentAlerts, setRecentAlerts] = useState<ElderRecentAlert[]>([]);
  const [externalTrigger, setExternalTrigger] = useState<ElderPhoneTrigger | null>(null);
  const [showConnection, setShowConnection] = useState(false);
  const [invite, setInvite] = useState<Invitation | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [inviteExpired, setInviteExpired] = useState(false);
  const startRequest = useRef<Promise<FamilyProfile> | null>(null);
  const triggerCounter = useRef(0);
  const profileEpoch = useRef(0);
  const activeSessionExpiry = useRef<string | null>(null);
  const inviteField = useRef<HTMLInputElement>(null);
  const connectionPanel = useRef<HTMLElement>(null);

  useEffect(() => {
    const receive = () => {
      const currentUrl = new URL(window.location.href);
      const fragment = new URLSearchParams(currentUrl.hash.slice(1));
      let shared: ElderPhoneTrigger | null = null;
      for (const params of [fragment, currentUrl.searchParams]) {
        const url = params.get('url')?.trim();
        const text = params.get('text')?.trim() || params.get('title')?.trim();
        if (url || text) {
          const input = url ? { inputType: 'URL' as const, value: url } : detectSmartInput(text ?? '');
          shared = {
            id: ++triggerCounter.current,
            inputType: input.inputType,
            inputValue: input.value,
            contextText: 'contextText' in input ? input.contextText : undefined,
            label: 'Vừa chia sẻ',
          };
          break;
        }
      }
      if (!shared) return;
      for (const key of ['url', 'text', 'title', 'device_id']) currentUrl.searchParams.delete(key);
      currentUrl.hash = '';
      window.history.replaceState(window.history.state, '', currentUrl);
      setExternalTrigger(shared);
    };
    queueMicrotask(receive);
    window.addEventListener('hashchange', receive);
    return () => window.removeEventListener('hashchange', receive);
  }, []);

  const ensureSession = useCallback(async () => {
    if (activeSessionExpiry.current && Date.parse(activeSessionExpiry.current) > Date.now()) return;
    if (!startRequest.current) {
      profileEpoch.current += 1;
      startRequest.current = familyRequest<FamilyProfile>('family-session', { method: 'POST' });
    }
    const request = startRequest.current;
    try {
      const next = await request;
      activeSessionExpiry.current = next.expires_at;
      setProfile(next);
    } finally {
      if (startRequest.current === request) startRequest.current = null;
    }
  }, []);

  const fetchRecentAlerts = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await familyRequest<ElderAlertsResponse>('alerts', { signal });
      if (!signal?.aborted) setRecentAlerts(data.alerts);
    } catch {
      // Bỏ qua nếu tạm mất mạng; chu kỳ polling kế tiếp sẽ tải lại
    }
  }, []);

  const refresh = useCallback(async (signal: AbortSignal) => {
    const epoch = profileEpoch.current;
    try {
      const next = await familyRequest<FamilyProfile & { role: FamilyRole }>('settings', { signal });
      if (signal.aborted || startRequest.current || epoch !== profileEpoch.current || next.role !== 'ELDER') return;
      activeSessionExpiry.current = next.expires_at;
      setProfile(next);
      if (next.connected) {
        setInvite(null);
        await fetchRecentAlerts(signal);
      } else {
        setRecentAlerts([]);
      }
    } catch (error) {
      if (signal.aborted || startRequest.current || epoch !== profileEpoch.current) return;
      if (error instanceof FamilyRequestError && error.status === 401) {
        activeSessionExpiry.current = null;
        setProfile(null);
        setInvite(null);
        setRecentAlerts([]);
      }
    }
  }, [fetchRecentAlerts]);
  useVisiblePolling(refresh);

  useEffect(() => {
    if (!invite) return;
    const timer = setTimeout(() => setInviteExpired(true), Math.max(0, Date.parse(invite.expires_at) - Date.now()));
    return () => clearTimeout(timer);
  }, [invite]);

  useEffect(() => {
    if (showConnection) connectionPanel.current?.focus();
  }, [showConnection]);

  const openConnection = () => {
    setShowConnection(true);
    setConnectionError('');
  };

  const closeConnection = () => {
    setShowConnection(false);
    setConfirmDisconnect(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-family-trigger]')?.focus());
  };

  const manageConnection = async (method: 'POST' | 'DELETE') => {
    setBusy(true);
    setCopied(false);
    setConnectionError('');
    profileEpoch.current += 1;
    try {
      await ensureSession();
      if (method === 'POST') {
        const next = await familyRequest<Invitation>('family-session/invite', { method });
        setInviteExpired(false);
        setInvite(next);
      } else {
        const next = await familyRequest<FamilyProfile>('family-session/invite', { method });
        setProfile(next);
        setInvite(null);
        setConfirmDisconnect(false);
      }
    } catch (error) {
      setConnectionError(messageFor(error, 'Kết nối đang gián đoạn. Bác thử lại nhé.'));
    } finally {
      profileEpoch.current += 1;
      setBusy(false);
    }
  };

  const inviteUrl = invite && typeof window !== 'undefined' ? new URL(invite.path, window.location.origin).href : '';
  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      inviteField.current?.select();
      setConnectionError('Bác có thể sao chép đường link đã được chọn.');
    }
  };

  return (
    <main className="min-h-dvh w-full bg-background">
      <ElderPhoneView
        standalone
        elderName={profile?.elder_name || 'Bố/Mẹ'}
        companionName={profile?.companion_name || 'người thân'}
        protectionLevel={profile?.protection_level || 'STRICT'}
        isConnected={Boolean(profile?.connected)}
        ensureSession={ensureSession}
        recentAlerts={recentAlerts}
        onRefreshRecentAlerts={() => void fetchRecentAlerts()}
        onOpenConnection={openConnection}
        externalTrigger={externalTrigger}
        connectionPanel={showConnection ? (
          <section ref={connectionPanel} tabIndex={-1} aria-labelledby="connection-heading" className="rounded-2xl border border-border bg-surface p-4 text-[16px]">
            <div className="flex items-center justify-between gap-3">
              <h2 id="connection-heading" className="text-xl font-bold text-safe-dark">
                {profile?.connected ? 'Kết nối gia đình' : 'Mời người thân'}
              </h2>
              <button type="button" aria-label="Đóng mục kết nối" className="grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-surface-muted" onClick={closeConnection}>
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            {profile?.connected ? (
              <p className="leading-relaxed">Đã kết nối với <strong>{profile.companion_name}</strong>. Người thân thấy cảnh báo nguy hiểm và nội dung bác gửi nhờ xem.</p>
            ) : (
              <p className="leading-relaxed text-muted">Gửi link này cho người bác tin tưởng. Người đó mở trên máy của mình rồi đồng ý kết nối. Link dùng một lần trong tối đa 10 phút.</p>
            )}
            {invite && !profile?.connected ? (
              <div className="mt-3 space-y-2">
                {inviteExpired ? <p role="status" className="font-semibold text-warn-dark">Link đã hết hạn. Bác có thể tạo link mới.</p> : (
                  <>
                    <input ref={inviteField} readOnly aria-label="Link mời người thân" value={inviteUrl} className="w-full rounded-xl bg-surface-muted px-3 py-3" />
                    <button type="button" className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-safe-soft px-3 font-bold text-safe-dark" onClick={() => void copyInvite()}>
                      {copied ? <Check aria-hidden="true" className="h-5 w-5" /> : <Copy aria-hidden="true" className="h-5 w-5" />}
                      {copied ? 'Đã sao chép link' : 'Sao chép link'}
                    </button>
                  </>
                )}
              </div>
            ) : null}
            {profile?.connected && !confirmDisconnect ? (
              <button type="button" className="mt-3 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl px-3 font-semibold text-warn-dark hover:bg-warn-soft" onClick={() => setConfirmDisconnect(true)}><Users aria-hidden="true" className="h-5 w-5" /> Ngắt kết nối</button>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {confirmDisconnect ? <p className="w-full text-warn-dark">Sau khi ngắt kết nối, thiết bị kia sẽ mất quyền xem cảnh báo của phiên này.</p> : null}
                <button type="button" disabled={busy} className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-safe px-4 font-bold text-white disabled:opacity-60" onClick={() => void manageConnection(confirmDisconnect ? 'DELETE' : 'POST')}>
                  <Link2 aria-hidden="true" className="h-5 w-5" />
                  {busy ? 'Đang xử lý…' : confirmDisconnect ? 'Xác nhận ngắt kết nối' : invite ? 'Tạo link mới' : 'Tạo link mời'}
                </button>
                {confirmDisconnect ? <button type="button" onClick={() => setConfirmDisconnect(false)} className="min-h-12 cursor-pointer rounded-xl px-3 font-semibold hover:bg-surface-muted" disabled={busy}>Hủy</button> : null}
                {invite && !profile?.connected ? <button type="button" disabled={busy} className="min-h-12 cursor-pointer rounded-xl px-3 font-semibold text-warn-dark hover:bg-warn-soft" onClick={() => void manageConnection('DELETE')}>Thu hồi lời mời</button> : null}
              </div>
            )}
            {connectionError ? <p role="alert" className="mt-2 text-warn-dark">{connectionError}</p> : null}
          </section>
        ) : null}
      />
    </main>
  );
}
