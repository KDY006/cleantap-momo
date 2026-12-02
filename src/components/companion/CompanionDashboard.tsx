'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { BellRing, History, LockKeyhole, Settings2, ShieldCheck, X } from 'lucide-react';
import { messageFor } from '@/components/family-client';
import type { AlertRow, ProtectionLevel, UpdateFamilySettingsRequest } from '@/types';
import { AlertCard, type ResolvableAlertStatus } from './AlertCard';
import { CallElderModal } from './CallElderModal';

interface CompanionDashboardProps {
  elderName?: string;
  companionName?: string;
  protectionLevel: ProtectionLevel;
  sessionKey?: string;
  alerts?: AlertRow[];
  demoAlerts?: AlertRow[];
  newAlertId?: string | null;
  connectionError?: string;
  onProtectionLevelChange: (level: ProtectionLevel) => Promise<void> | void;
  onResolveAlert?: (id: string, status: ResolvableAlertStatus) => Promise<void>;
  onResolveDemoAlert?: (id: string, status: ResolvableAlertStatus) => void;
  onSaveNames?: (updates: UpdateFamilySettingsRequest) => Promise<void>;
  onRefresh?: () => Promise<void>;
}

export function CompanionDashboard({
  elderName = 'Mẹ', companionName = 'Minh', protectionLevel, sessionKey,
  alerts, demoAlerts, newAlertId, connectionError, onProtectionLevelChange,
  onResolveAlert, onResolveDemoAlert, onSaveNames, onRefresh,
}: CompanionDashboardProps) {
  const [view, setView] = useState<'PENDING' | 'HISTORY'>('PENDING');
  const [showSettings, setShowSettings] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savingMode, setSavingMode] = useState(false);
  const [actionError, setActionError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [resolving, setResolving] = useState<Record<string, ResolvableAlertStatus | undefined>>({});
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [callAlert, setCallAlert] = useState<AlertRow | null>(null);
  const [elderPhone, setElderPhone] = useState('');
  const [now, setNow] = useState(0);
  const pendingHeading = useRef<HTMLHeadingElement>(null);
  const settingsPanel = useRef<HTMLElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const focusPending = useRef(false);

  const demo = demoAlerts !== undefined;
  const phoneStorageKey = !demo && sessionKey ? `cham_an_tam_elder_phone:${sessionKey}` : null;

  useEffect(() => {
    if (!phoneStorageKey) return;
    let saved = '';
    try {
      saved = window.localStorage.getItem(phoneStorageKey) || '';
    } catch {
      saved = '';
    }
    if (saved) {
      const timer = setTimeout(() => setElderPhone(saved), 0);
      return () => clearTimeout(timer);
    }
  }, [phoneStorageKey]);
  const feed = demoAlerts ?? alerts ?? [];
  const pending = feed.filter(({ status }) => status === 'PENDING');
  const history = feed.filter(({ status }) => status !== 'PENDING');
  const latest = demo ? feed[0]?.status === 'PENDING' ? feed[0].id : null : newAlertId;
  const showNotice = Boolean(latest && dismissed !== latest && pending.some(({ id }) => id === latest));

  useEffect(() => {
    const update = () => setNow(Date.now());
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 30_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (showSettings) settingsPanel.current?.focus();
  }, [showSettings]);
  useEffect(() => {
    if (view === 'PENDING' && focusPending.current) {
      focusPending.current = false;
      pendingHeading.current?.focus();
    }
  }, [view]);

  const changeMode = async (level: ProtectionLevel) => {
    if (protectionLevel === level || savingMode) return;
    setSavingMode(true);
    setActionError('');
    setConfirmation('');
    try {
      await onProtectionLevelChange(level);
      setConfirmation('Đã cập nhật chế độ bảo vệ.');
    } catch (error) {
      setActionError(messageFor(error, 'Chưa đổi được chế độ. Bạn thử lại nhé.'));
    } finally {
      setSavingMode(false);
    }
  };

  const resolve = async (id: string, status: ResolvableAlertStatus) => {
    if (resolving[id]) return;
    setResolving((previous) => ({ ...previous, [id]: status }));
    setActionError('');
    setConfirmation('');
    try {
      if (demo) onResolveDemoAlert?.(id, status);
      else await onResolveAlert?.(id, status);
      setConfirmation('Đã lưu phản hồi cho Bố/Mẹ.');
    } catch (error) {
      setActionError(messageFor(error, 'Chưa lưu được phản hồi. Bạn có thể thử lại ngay trên thẻ cảnh báo.'));
    } finally {
      setResolving((previous) => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
    }
  };

  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const phone = String(values.get('elder_phone') || '').replace(/[\s.-]/g, '');
    setActionError('');
    setConfirmation('');
    if (phone && !/^\+?\d{8,15}$/.test(phone)) {
      setActionError('Nhập số điện thoại hợp lệ để mở trình gọi.');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveNames?.({
        elder_name: String(values.get('elder_name') || ''),
        companion_name: String(values.get('companion_name') || ''),
      });
      setElderPhone(phone);
      if (phoneStorageKey) {
        try {
          if (phone) window.localStorage.setItem(phoneStorageKey, phone);
          else window.localStorage.removeItem(phoneStorageKey);
        } catch {
          // Bỏ qua nếu trình duyệt chặn localStorage
        }
      }
      setConfirmation('Đã lưu cài đặt gia đình.');
    } catch (error) {
      setActionError(messageFor(error, 'Chưa lưu được cài đặt. Vui lòng thử lại.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section aria-label="Màn hình Người đồng hành" className={demo
      ? 'relative mx-auto flex h-[768px] w-full max-w-[400px] flex-col overflow-hidden rounded-[36px] bg-background outline outline-[5px] outline-[#262422]'
      : 'mx-auto min-h-dvh w-full max-w-md bg-background'}>
      {demo ? <div aria-hidden="true" className="flex items-center justify-between px-6 pb-1.5 pt-2.5 text-[12px] font-semibold"><span>09:41</span><div className="h-3 w-16 rounded-full bg-border" /><span>100%</span></div> : null}
      <header className="flex shrink-0 items-center gap-3 border-b border-border bg-surface px-4 py-3">
        <Image src="/logo.png" alt="" width={40} height={40} className="shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          {demo ? <p className="text-lg font-bold">Chạm An Tâm</p> : <h1 className="text-lg font-bold">Người đồng hành</h1>}
          <p className="text-[13px] font-semibold text-safe-dark">{demo ? 'Mô phỏng Mini App MoMo' : 'Chạm An Tâm'}</p>
        </div>
        <button ref={settingsButton} type="button" aria-expanded={showSettings} aria-controls="companion-settings" onClick={() => setShowSettings((previous) => !previous)} className="inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-[14px] font-bold text-safe-dark hover:bg-safe-soft">
          <Settings2 aria-hidden="true" className="h-5 w-5 shrink-0" /> Cài đặt
        </button>
      </header>
      <div className={demo ? 'min-h-0 flex-1 space-y-4 overflow-y-auto px-3.5 py-4' : 'space-y-4 px-4 py-5'}>
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3.5">
          <div aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-safe-soft font-bold text-safe-dark">{elderName.slice(0, 1).toLocaleUpperCase('vi')}</div>
          <div className="min-w-0 flex-1">
            <p className="break-words text-lg font-bold leading-tight">{elderName}</p>
            <p className="mt-1 text-[14px] text-muted">{demo ? 'Hồ sơ gia đình mẫu' : 'Đã kết nối phiên gia đình'}</p>
          </div>
          {elderPhone ? <a href={'tel:' + elderPhone} className="inline-flex min-h-12 items-center rounded-xl bg-safe-soft px-3 text-[14px] font-bold text-safe-dark">Gọi</a> : null}
        </div>

        {showNotice ? (
          <div role="status" className="flex items-center gap-1 rounded-xl bg-warn-soft text-warn-dark">
            <button type="button" className="flex min-h-12 flex-1 cursor-pointer items-center gap-2 px-3 py-2 text-left text-[14px] font-bold" onClick={() => {
              if (view === 'PENDING') pendingHeading.current?.focus();
              else { focusPending.current = true; setView('PENDING'); }
              setDismissed(latest ?? null);
            }}>
              <BellRing aria-hidden="true" className="h-4 w-4 shrink-0" /> {demo ? 'Thông báo mô phỏng · Máy ' + elderName : 'Có cảnh báo mới từ ' + elderName}
            </button>
            <button type="button" onClick={() => setDismissed(latest ?? null)} aria-label="Đóng thông báo" className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-surface/70"><X aria-hidden="true" className="size-4" /></button>
          </div>
        ) : null}
        {connectionError ? <div role="alert" className="rounded-xl bg-warn-soft px-3 py-2 text-[14px] text-warn-dark">
          <p>{connectionError}</p>
          {onRefresh ? <button type="button" onClick={() => void onRefresh()} className="min-h-12 cursor-pointer font-bold underline">Tải lại cảnh báo</button> : null}
        </div> : null}
        {actionError ? <p role="alert" className="rounded-xl bg-warn-soft p-3 text-[15px] text-warn-dark">{actionError}</p> : null}
        {confirmation ? <p role="status" className="rounded-xl bg-safe-soft p-3 text-[15px] text-safe-dark">{confirmation}</p> : null}

        <div role="group" aria-label="Danh sách cảnh báo" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1">
          <button type="button" aria-pressed={view === 'PENDING'} onClick={() => setView('PENDING')} className={segment(view === 'PENDING')}>Cần xử lý ({pending.length})</button>
          <button type="button" aria-pressed={view === 'HISTORY'} onClick={() => setView('HISTORY')} className={segment(view === 'HISTORY')}>Đã xử lý ({history.length})</button>
        </div>
        <section aria-labelledby="companion-alerts" className="space-y-3">
          <h2 id="companion-alerts" ref={pendingHeading} tabIndex={-1} className="px-1 text-lg font-bold">{view === 'PENDING' ? 'Cần bạn hỗ trợ' : 'Cảnh báo đã xử lý'}</h2>
          {(view === 'PENDING' ? pending : history).map((alert) => (
            <AlertCard key={alert.id} alert={alert} elderName={elderName} nowMs={now} isNew={latest === alert.id && showNotice}
              resolvingStatus={resolving[alert.id]} onResolve={(id, status) => void resolve(id, status)} onCallElder={setCallAlert} />
          ))}
          {view === 'PENDING' && !pending.length ? (
            <div className="flex items-start gap-3 rounded-2xl bg-safe-soft p-4 text-safe-dark">
              <ShieldCheck aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0" />
              <div><p className="font-bold">Chưa có cảnh báo cần xử lý</p><p className="mt-1 text-[14px] leading-snug">Cảnh báo nguy hiểm hoặc lời nhờ từ {elderName} sẽ hiện ở đây.</p></div>
            </div>
          ) : null}
          {view === 'HISTORY' && !history.length ? <p className="flex items-start gap-2 rounded-2xl bg-surface p-4 text-[15px] text-muted"><History aria-hidden="true" className="h-5 w-5 shrink-0" /> Chưa có cảnh báo đã xử lý.</p> : null}
        </section>

        {demo || showSettings ? (
          <section ref={settingsPanel} id="companion-settings" tabIndex={-1} aria-labelledby="companion-protection" className="rounded-2xl border border-border bg-surface p-3.5">
            <h2 id="companion-protection" className="text-lg font-bold">Chế độ bảo vệ</h2>
            <div role="group" aria-label="Chọn chế độ bảo vệ" className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1">
              {(['BASIC', 'STRICT'] as const).map((level) => <button key={level} type="button" aria-pressed={protectionLevel === level} disabled={savingMode} onClick={() => void changeMode(level)} className={segment(level === protectionLevel)}>{level === 'BASIC' ? 'Cơ bản' : 'Nghiêm ngặt'}</button>)}
            </div>
            <p aria-live="polite" className="mt-2 text-[14px] leading-relaxed text-muted">
              {savingMode ? 'Đang lưu chế độ…' : protectionLevel === 'STRICT'
                ? 'Chặn link nguy hiểm. Nội dung đáng ngờ chờ người đồng hành xác nhận an toàn.'
                : 'Chặn link nguy hiểm. Bố/Mẹ có thể xem tiếp nội dung đáng ngờ sau khi đọc cảnh báo.'}
            </p>
            {demo ? <p className="mt-2 text-[14px] font-semibold text-safe-dark">Thử kịch bản 4, 5 hoặc 8 để so sánh hai chế độ.</p> : (
              <form onSubmit={(event) => void saveSettings(event)} className="mt-4 space-y-3 border-t border-border pt-4 text-[15px]">
                <h3 className="font-bold">Kết nối gia đình</h3>
                <label className="block font-semibold">Tên hiển thị của Bố/Mẹ<input name="elder_name" required maxLength={48} defaultValue={elderName} className={field} /></label>
                <label className="block font-semibold">Tên hiển thị của bạn<input name="companion_name" required maxLength={48} defaultValue={companionName} className={field} /></label>
                <label className="block font-semibold">Số điện thoại để gọi trong phiên này<input name="elder_phone" type="tel" maxLength={24} defaultValue={elderPhone} className={field} /></label>
                <p className="text-[13px] text-muted">Bố/Mẹ có thể quản lý hoặc ngắt kết nối trên máy của mình.</p>
                <button type="submit" disabled={isSaving} className="min-h-12 cursor-pointer rounded-xl bg-safe px-4 font-bold text-white disabled:opacity-60">{isSaving ? 'Đang lưu…' : 'Lưu cài đặt'}</button>
              </form>
            )}
          </section>
        ) : null}
        <p className="flex items-start gap-2 px-1 text-[13px] leading-relaxed text-muted"><LockKeyhole aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-safe" /> Bạn chỉ thấy cảnh báo và nội dung được chủ động gửi nhờ xem.</p>
      </div>
      {demo ? <div aria-hidden="true" className="flex shrink-0 justify-center py-2"><div className="h-1 w-24 rounded-full bg-border" /></div> : null}
      {callAlert ? <CallElderModal key={callAlert.id} alert={callAlert} elderName={elderName} companionName={companionName} elderPhone={elderPhone} demo={demo}
        onConfigurePhone={demo ? undefined : () => { setCallAlert(null); setShowSettings(true); settingsButton.current?.focus(); }}
        onClose={() => setCallAlert(null)} /> : null}
    </section>
  );
}

function segment(active: boolean) {
  return 'min-h-12 min-w-0 cursor-pointer rounded-lg px-2 py-1 text-center text-[14px] font-bold leading-snug disabled:opacity-60 ' + (active ? 'bg-safe text-white' : 'text-foreground hover:bg-surface');
}

const field = 'mt-1 block min-h-12 w-full rounded-xl bg-surface-muted px-3 py-2 font-normal';
