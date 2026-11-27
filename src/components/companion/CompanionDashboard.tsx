'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  BellRing,
  Copy,
  LockKeyhole,
  RefreshCw,
  X,
} from 'lucide-react';
import { DEFAULT_DEVICE_ID, SUPABASE_TABLES, getSupabaseClient } from '@/lib/supabase';
import type {
  AlertRow,
  AlertStatus,
  CompanionAlertsResponse,
  CompanionResolveRequest,
  CompanionResolveResponse,
  FamilySettingsRow,
  ProtectionLevel,
} from '@/types';
import { AlertCard, type ResolvableAlertStatus } from './AlertCard';
import { CallElderModal } from './CallElderModal';
import {
  ELDER_PHONE_STORAGE_KEY,
  FamilyPairingModal,
} from './FamilyPairingModal';

export interface CompanionDashboardProps {
  deviceId?: string;
  elderName?: string;
  companionName?: string;
  pairingCode?: string;
  protectionLevel: ProtectionLevel;
  onProtectionLevelChange?: (level: ProtectionLevel) => Promise<void> | void;
}

type RealtimeConnectionState = 'CONNECTING' | 'SUBSCRIBED' | 'ERROR';
type StatusFilter = 'ALL' | AlertStatus;

function sortAlertsNewestFirst(items: AlertRow[]): AlertRow[] {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.created_at) || 0;
    const timeB = Date.parse(b.created_at) || 0;
    return timeB - timeA;
  });
}

export function CompanionDashboard({
  deviceId,
  elderName,
  companionName,
  pairingCode,
  protectionLevel,
  onProtectionLevelChange,
}: CompanionDashboardProps) {
  const effectiveDeviceId = deviceId?.trim() || DEFAULT_DEVICE_ID;

  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [fetchedSettings, setFetchedSettings] = useState<FamilySettingsRow | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionState>('CONNECTING');
  const [showNewAlertToast, setShowNewAlertToast] = useState(false);
  const [freshAlertIds, setFreshAlertIds] = useState<Record<string, boolean>>({});
  const [resolvingMap, setResolvingMap] = useState<Record<string, ResolvableAlertStatus | undefined>>({});
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [activeCallAlert, setActiveCallAlert] = useState<AlertRow | null>(null);
  const [showPairingModal, setShowPairingModal] = useState(false);
  const [elderPhone, setElderPhone] = useState('');
  const [isUpdatingMode, setIsUpdatingMode] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);

  const toastTimerRef = useRef<number | null>(null);
  const freshTimersRef = useRef<Record<string, number>>({});

  const effectiveElderName = elderName?.trim() || fetchedSettings?.elder_name || 'Mẹ';
  const effectiveCompanionName =
    companionName?.trim() || fetchedSettings?.companion_name || 'Minh (Con trai)';
  const effectivePairingCode = pairingCode?.trim() || fetchedSettings?.pairing_code || '886622';

  const fetchAlerts = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsInitialLoading(true);
      }
      setFetchError(null);

      try {
        const res = await fetch(
          `/api/v1/companion/alerts?device_id=${encodeURIComponent(effectiveDeviceId)}`,
          {
            method: 'GET',
            cache: 'no-store',
          }
        );

        if (!res.ok) {
          throw new Error('Chưa thể tải danh sách thông báo lúc này. Bạn vui lòng bấm thử lại nhé.');
        }

        const data = (await res.json()) as CompanionAlertsResponse;
        setAlerts(sortAlertsNewestFirst(Array.isArray(data.alerts) ? data.alerts : []));
        setNowMs(Date.now());
        if (data.settings) {
          setFetchedSettings(data.settings);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể kết nối máy chủ để tải thông báo.';
        setFetchError(message);
      } finally {
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [effectiveDeviceId]
  );

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const res = await fetch(
          `/api/v1/companion/alerts?device_id=${encodeURIComponent(effectiveDeviceId)}`,
          {
            method: 'GET',
            cache: 'no-store',
          }
        );

        if (!active) return;

        if (!res.ok) {
          throw new Error('Chưa thể tải danh sách thông báo lúc này. Bạn vui lòng bấm thử lại nhé.');
        }

        const data = (await res.json()) as CompanionAlertsResponse;
        if (!active) return;

        setAlerts(sortAlertsNewestFirst(Array.isArray(data.alerts) ? data.alerts : []));
        setNowMs(Date.now());
        if (data.settings) {
          setFetchedSettings(data.settings);
        }
        setFetchError(null);
      } catch (err) {
        if (!active) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể kết nối máy chủ để tải thông báo.';
        setFetchError(message);
      } finally {
        if (active) {
          setIsInitialLoading(false);
        }
      }
    };

    void loadInitial();

    return () => {
      active = false;
    };
  }, [effectiveDeviceId]);

  useEffect(() => {
    let active = true;
    let supabaseClient: ReturnType<typeof getSupabaseClient> | null = null;
    let channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null = null;

    const triggerNewAlertHighlight = (alertId: string) => {
      setShowNewAlertToast(true);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setShowNewAlertToast(false);
      }, 5000);

      setFreshAlertIds((prev) => ({ ...prev, [alertId]: true }));
      if (freshTimersRef.current[alertId]) {
        window.clearTimeout(freshTimersRef.current[alertId]);
      }
      freshTimersRef.current[alertId] = window.setTimeout(() => {
        setFreshAlertIds((prev) => {
          const next = { ...prev };
          delete next[alertId];
          return next;
        });
        delete freshTimersRef.current[alertId];
      }, 9000);
    };

    const connectRealtime = async () => {
      try {
        supabaseClient = getSupabaseClient();
        if (!active) return;

        const channelName = `companion-alerts:${effectiveDeviceId}:${Date.now()}`;
        channel = supabaseClient
          .channel(channelName)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: SUPABASE_TABLES.ALERTS,
              filter: `device_id=eq.${effectiveDeviceId}`,
            },
            (payload) => {
              if (!active) return;
              const incoming = payload.new as AlertRow | null;
              if (!incoming || !incoming.id) return;

              setAlerts((prev) => {
                const exists = prev.some((item) => item.id === incoming.id);
                if (exists) {
                  return prev.map((item) => (item.id === incoming.id ? incoming : item));
                }
                return [incoming, ...prev];
              });
              setNowMs(Date.now());

              setStatusFilter((prev) =>
                prev === 'CONFIRMED_SCAM' || prev === 'MARKED_SAFE' ? 'ALL' : prev
              );
              triggerNewAlertHighlight(incoming.id);
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: SUPABASE_TABLES.ALERTS,
              filter: `device_id=eq.${effectiveDeviceId}`,
            },
            (payload) => {
              if (!active) return;
              const updated = payload.new as AlertRow | null;
              if (!updated || !updated.id) return;

              setAlerts((prev) => {
                const exists = prev.some((item) => item.id === updated.id);
                if (!exists) return prev;
                return sortAlertsNewestFirst(
                  prev.map((item) => (item.id === updated.id ? updated : item))
                );
              });
              if (updated.status === 'PENDING') {
                setNowMs(Date.now());
                triggerNewAlertHighlight(updated.id);
              }
              setActiveCallAlert((current) =>
                current && current.id === updated.id ? updated : current
              );
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'DELETE',
              schema: 'public',
              table: SUPABASE_TABLES.ALERTS,
              filter: `device_id=eq.${effectiveDeviceId}`,
            },
            (payload) => {
              if (!active) return;
              const removed = payload.old as Partial<AlertRow> | null;
              if (!removed?.id) return;
              setAlerts((prev) => prev.filter((item) => item.id !== removed.id));
            }
          )
          .subscribe((status) => {
            if (!active) return;
            if (status === 'SUBSCRIBED') {
              setRealtimeStatus('SUBSCRIBED');
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              setRealtimeStatus('ERROR');
            } else {
              setRealtimeStatus('CONNECTING');
            }
          });
      } catch {
        if (active) {
          setRealtimeStatus('ERROR');
        }
      }
    };

    void connectRealtime();

    return () => {
      active = false;
      if (supabaseClient && channel) {
        void supabaseClient.removeChannel(channel);
      }
    };
  }, [effectiveDeviceId]);

  useEffect(() => {
    const initTimerId = window.setTimeout(() => {
      setNowMs(Date.now());
      try {
        const savedPhone = window.localStorage.getItem(ELDER_PHONE_STORAGE_KEY)?.trim();
        if (savedPhone) {
          setElderPhone(savedPhone);
        }
      } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
      }
    }, 0);
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => {
      window.clearTimeout(initTimerId);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    const timersMap = freshTimersRef.current;
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      Object.values(timersMap).forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleResolveAlert = useCallback(
    async (alertId: string, nextStatus: ResolvableAlertStatus) => {
      setActionError(null);
      setResolvingMap((prev) => ({ ...prev, [alertId]: nextStatus }));

      let previousAlert: AlertRow | undefined;
      setAlerts((prev) =>
        prev.map((item) => {
          if (item.id === alertId) {
            previousAlert = item;
            return { ...item, status: nextStatus };
          }
          return item;
        })
      );

      try {
        const body: CompanionResolveRequest = {
          alert_id: alertId,
          status: nextStatus,
        };

        const res = await fetch('/api/v1/companion/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          throw new Error('Chưa lưu được trạng thái xử lý lúc này, vui lòng thử lại.');
        }

        const data = (await res.json()) as CompanionResolveResponse;
        if (data.alert) {
          setAlerts((prev) =>
            prev.map((item) => (item.id === data.alert.id ? data.alert : item))
          );
        }
      } catch (err) {
        if (previousAlert) {
          const rollback = previousAlert;
          setAlerts((prev) =>
            prev.map((item) => (item.id === alertId ? rollback : item))
          );
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Chưa lưu được thao tác, vui lòng thử lại.';
        setActionError(message);
      } finally {
        setResolvingMap((prev) => {
          const next = { ...prev };
          delete next[alertId];
          return next;
        });
      }
    },
    []
  );

  const handleProfileSaved = useCallback(
    (updated: Partial<FamilySettingsRow>, nextElderPhone: string) => {
      setElderPhone(nextElderPhone);
      setFetchedSettings((prev) =>
        prev
          ? { ...prev, ...updated }
          : ({
            id: '',
            device_id: effectiveDeviceId,
            elder_name: updated.elder_name || 'Mẹ',
            companion_name: updated.companion_name || 'Minh (Con trai)',
            pairing_code: updated.pairing_code || effectivePairingCode,
            protection_level: updated.protection_level || protectionLevel,
            updated_at: updated.updated_at || '',
          } as FamilySettingsRow)
      );
    },
    [effectiveDeviceId, effectivePairingCode, protectionLevel]
  );

  const handleProtectionSwitch = useCallback(
    async (nextLevel: ProtectionLevel) => {
      if (!onProtectionLevelChange || nextLevel === protectionLevel || isUpdatingMode) {
        return;
      }
      setIsUpdatingMode(true);
      try {
        await onProtectionLevelChange(nextLevel);
      } finally {
        setIsUpdatingMode(false);
      }
    },
    [onProtectionLevelChange, protectionLevel, isUpdatingMode]
  );

  const counts = useMemo(() => {
    let pending = 0;
    let confirmedScam = 0;
    let markedSafe = 0;
    for (const item of alerts) {
      if (item.status === 'PENDING') pending += 1;
      else if (item.status === 'CONFIRMED_SCAM') confirmedScam += 1;
      else if (item.status === 'MARKED_SAFE') markedSafe += 1;
    }
    return { pending, confirmedScam, markedSafe };
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    if (statusFilter === 'ALL') return alerts;
    return alerts.filter((item) => item.status === statusFilter);
  }, [alerts, statusFilter]);

  const modeLabel = protectionLevel === 'STRICT' ? 'Nghiêm ngặt' : 'Cơ bản';

  return (
    <section
      aria-label="Bảng điều khiển Người đồng hành tin cậy"
      className="flex w-full flex-col gap-4 text-foreground"
    >
      {/* 1. HEADER TỐI GIẢN: Logo mới + Trạng thái Realtime tĩnh + Công tắc Cơ bản/Nghiêm ngặt + Quyền riêng tư */}
      <div className="rounded-2xl bg-surface px-5 py-4 shadow-[0_6px_20px_-10px_rgba(22,21,20,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src="/logo.png"
              alt="Logo Chạm Sạch"
              width={42}
              height={42}
              className="h-10.5 w-10.5 shrink-0 rounded-xl object-contain"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-bold text-foreground sm:text-[17px]">
                  {effectiveElderName} đang được bảo vệ — {modeLabel}
                </h2>
                <span className="inline-flex items-center rounded-full bg-[#FDF2F8] px-2.5 py-0.5 text-[12px] font-bold text-[#9D174D]">
                  MoMo Family Shield
                </span>
              </div>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${realtimeStatus === 'SUBSCRIBED'
                    ? 'bg-safe-accent'
                    : realtimeStatus === 'ERROR'
                      ? 'bg-warn'
                      : 'bg-[#D97706]'
                    }`}
                  aria-hidden="true"
                />
                <span>
                  {realtimeStatus === 'SUBSCRIBED'
                    ? 'Kết nối trực tiếp ổn định'
                    : realtimeStatus === 'ERROR'
                      ? 'Tạm gián đoạn kết nối'
                      : 'Đang kết nối...'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPairingModal(true)}
              title="Mở cài đặt ghép đôi gia đình & số điện thoại gọi nhanh"
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-surface-muted px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-border/70"
            >
              <span className="font-mono tracking-wider text-safe-dark tabular-nums">
                Mã {effectivePairingCode}
              </span>
              <Copy className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            </button>

            {onProtectionLevelChange ? (
              <div
                className="inline-flex rounded-full bg-surface-muted p-1"
                role="group"
                aria-label="Chọn chế độ bảo vệ"
              >
                <button
                  type="button"
                  disabled={isUpdatingMode}
                  aria-pressed={protectionLevel === 'BASIC'}
                  onClick={() => void handleProtectionSwitch('BASIC')}
                  className={`min-h-[34px] cursor-pointer rounded-full px-3.5 py-1 text-[13px] font-semibold transition-colors ${protectionLevel === 'BASIC'
                    ? 'bg-surface text-safe-dark shadow-2xs'
                    : 'text-muted hover:text-foreground'
                    }`}
                >
                  Cơ bản
                </button>
                <button
                  type="button"
                  disabled={isUpdatingMode}
                  aria-pressed={protectionLevel === 'STRICT'}
                  onClick={() => void handleProtectionSwitch('STRICT')}
                  className={`min-h-[34px] cursor-pointer rounded-full px-3.5 py-1 text-[13px] font-semibold transition-colors ${protectionLevel === 'STRICT'
                    ? 'bg-safe text-white'
                    : 'text-muted hover:text-foreground'
                    }`}
                >
                  Nghiêm ngặt
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => void fetchAlerts({ silent: true })}
              disabled={isRefreshing}
              aria-label="Làm mới danh sách thông báo"
              title="Làm mới"
              className="inline-flex h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-muted transition-colors hover:bg-border/70 hover:text-safe-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-safe' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-2.5 text-[13px] text-muted">
          <LockKeyhole className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
          <p className="max-w-[56ch] leading-snug">
            <strong className="font-semibold text-foreground">Quyền riêng tư:</strong> Không lưu
            lịch sử đọc tin thông thường của {effectiveElderName} — chỉ hiển thị cảnh báo nguy hiểm
            cao hoặc khi {effectiveElderName} chủ động bấm nhờ xem giúp.
          </p>
        </div>
      </div>

      {/* 2. THANH LỌC TRẠNG THÁI GỌN GÀNG */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-surface px-4 py-2.5 shadow-[0_4px_14px_-8px_rgba(22,21,20,0.07)]">
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-bold text-foreground">
            Trung tâm cảnh báo thời gian thực
          </h3>
          {statusFilter !== 'ALL' ? (
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className="cursor-pointer text-[13px] font-semibold text-safe-dark hover:underline"
            >
              • Xem tất cả ({alerts.length})
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === 'PENDING' ? 'ALL' : 'PENDING'))
            }
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold transition-colors ${statusFilter === 'PENDING'
              ? 'bg-warn text-white'
              : 'bg-surface-muted text-muted hover:text-foreground'
              }`}
          >
            <span>Chờ xử lý</span>
            <strong>{counts.pending}</strong>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === 'CONFIRMED_SCAM' ? 'ALL' : 'CONFIRMED_SCAM'
              )
            }
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold transition-colors ${statusFilter === 'CONFIRMED_SCAM'
              ? 'bg-warn-soft text-warn-dark'
              : 'bg-surface-muted text-muted hover:text-foreground'
              }`}
          >
            <span>Đã chặn</span>
            <strong>{counts.confirmedScam}</strong>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === 'MARKED_SAFE' ? 'ALL' : 'MARKED_SAFE'
              )
            }
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold transition-colors ${statusFilter === 'MARKED_SAFE'
              ? 'bg-safe-soft text-safe-dark'
              : 'bg-surface-muted text-muted hover:text-foreground'
              }`}
          >
            <span>Đã mở khóa</span>
            <strong>{counts.markedSafe}</strong>
          </button>
        </div>
      </div>

      {/* Toast cảnh báo Realtime mới */}
      {showNewAlertToast ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-2xl bg-warn-soft px-4 py-2.5 text-[14px] font-semibold text-warn-dark"
        >
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
            <span>Vừa có cảnh báo mới từ máy {effectiveElderName}!</span>
          </div>
          <button
            type="button"
            onClick={() => setShowNewAlertToast(false)}
            aria-label="Đóng thông báo"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-warn-dark transition hover:bg-surface/60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl bg-warn-soft px-4 py-2.5 text-[13px] font-semibold text-warn-dark"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="cursor-pointer font-bold underline"
          >
            Đóng
          </button>
        </div>
      ) : null}

      {/* 3. DANH SÁCH THÔNG BÁO THỜI GIAN THỰC (cân bằng chiều cao với cột điện thoại trên Desktop) */}
      <div className="flex min-h-[420px] flex-col gap-3.5 lg:max-h-[568px] lg:overflow-y-auto lg:pr-1.5">
        {isInitialLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Đang tải danh sách thông báo">
            {[1, 2].map((idx) => (
              <div key={idx} className="animate-pulse rounded-2xl bg-surface p-5">
                <div className="flex items-center justify-between">
                  <div className="h-5 w-40 rounded-full bg-surface-muted" />
                  <div className="h-4 w-20 rounded-full bg-surface-muted" />
                </div>
                <div className="mt-3 h-5 w-3/4 rounded-lg bg-surface-muted" />
                <div className="mt-3 h-16 w-full rounded-2xl bg-safe-soft" />
              </div>
            ))}
          </div>
        ) : null}

        {!isInitialLoading && fetchError ? (
          <div className="rounded-2xl bg-surface p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-warn" aria-hidden="true" />
            <p className="mt-2 text-[15px] font-bold text-foreground">
              Chưa thể tải thông báo ngay lúc này
            </p>
            <p className="mt-1 text-[14px] text-muted">{fetchError}</p>
            <button
              type="button"
              onClick={() => void fetchAlerts()}
              className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-safe px-4 py-2 text-[14px] font-semibold text-white transition hover:bg-safe-dark"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Thử tải lại
            </button>
          </div>
        ) : null}

        {!isInitialLoading && !fetchError && filteredAlerts.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-3xl bg-surface px-6 py-14 text-center">
            <Image
              src="/logo.png"
              alt=""
              width={52}
              height={52}
              className="h-13 w-13 rounded-2xl object-contain"
            />
            <p className="mt-4 text-[17px] font-bold text-foreground">
              {statusFilter === 'ALL'
                ? `Vùng Xanh của ${effectiveElderName} đang rất bình yên`
                : 'Không có thông báo nào trong mục này'}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-muted">
              {statusFilter === 'ALL'
                ? `Khi Chạm Sạch chặn đường link nguy hiểm cao hoặc khi ${effectiveElderName} bấm nhờ xem giúp, cảnh báo sẽ xuất hiện tức thì tại đây.`
                : 'Bạn có thể bấm “Xem tất cả” để xem lại các cảnh báo gần đây.'}
            </p>
          </div>
        ) : null}

        {!isInitialLoading && !fetchError && filteredAlerts.length > 0 ? (
          <div className="flex flex-col gap-3.5">
            {filteredAlerts.map((alert) => (
              <AlertCard
                key={alert.id}
                alert={alert}
                elderName={effectiveElderName}
                nowMs={nowMs}
                isNew={Boolean(freshAlertIds[alert.id])}
                resolvingStatus={resolvingMap[alert.id] ?? null}
                onResolve={(id, status) => void handleResolveAlert(id, status)}
                onCallElder={(targetAlert) => setActiveCallAlert(targetAlert)}
              />
            ))}
          </div>
        ) : null}
      </div>

      {activeCallAlert ? (
        <CallElderModal
          key={activeCallAlert.id}
          alert={activeCallAlert}
          elderName={effectiveElderName}
          companionName={effectiveCompanionName}
          elderPhone={elderPhone}
          onConfigurePhone={() => {
            setActiveCallAlert(null);
            setShowPairingModal(true);
          }}
          onClose={() => setActiveCallAlert(null)}
        />
      ) : null}

      {showPairingModal ? (
        <FamilyPairingModal
          deviceId={effectiveDeviceId}
          elderName={effectiveElderName}
          companionName={effectiveCompanionName}
          pairingCode={effectivePairingCode}
          initialElderPhone={elderPhone}
          onSaved={handleProfileSaved}
          onClose={() => setShowPairingModal(false)}
        />
      ) : null}
    </section>
  );
}

export default CompanionDashboard;
