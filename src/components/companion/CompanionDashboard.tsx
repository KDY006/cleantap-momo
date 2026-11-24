'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Check,
  Copy,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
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
  const [copiedCode, setCopiedCode] = useState(false);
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
          throw new Error(`Không thể tải danh sách thông báo (HTTP ${res.status}).`);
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

  // Tải danh sách cảnh báo ban đầu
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
          throw new Error(`Không thể tải danh sách thông báo (HTTP ${res.status}).`);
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

  // Đăng ký kênh Supabase Realtime cho bảng `alerts`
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
                return prev.map((item) => (item.id === updated.id ? updated : item));
              });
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
          throw new Error(`Không thể cập nhật trạng thái cảnh báo (HTTP ${res.status}).`);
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

  const handleCopyPairingCode = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(effectivePairingCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  }, [effectivePairingCode]);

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
      className="flex w-full flex-col gap-4 text-stone-900"
    >
      {/* 1. HEADER GỘP TỐI GIẢN (TỐI ĐA 2 DÒNG: TRẠNG THÁI + CÔNG TẮC + QUYỀN RIÊNG TƯ) */}
      <div className="rounded-2xl bg-white px-5 py-3.5 shadow-sm">
        {/* Dòng 1: Trạng thái bảo vệ + Realtime + Mã ghép đôi + Công tắc chế độ */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-safe text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <h2 className="text-[16px] font-bold text-stone-900 sm:text-[17px]">
                  {effectiveElderName} đang được bảo vệ — {modeLabel}
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-stone-500">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      realtimeStatus === 'SUBSCRIBED'
                        ? 'animate-pulse bg-safe'
                        : realtimeStatus === 'ERROR'
                          ? 'bg-warn'
                          : 'animate-pulse bg-amber-400'
                    }`}
                    aria-hidden="true"
                  />
                  {realtimeStatus === 'SUBSCRIBED' ? 'Realtime đang hoạt động' : 'Đang kết nối...'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mã ghép đôi gọn */}
            <button
              type="button"
              onClick={() => void handleCopyPairingCode()}
              title="Nhấn để sao chép mã ghép đôi gia đình"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-stone-100 px-3 text-[12px] font-semibold text-stone-700 transition-colors hover:bg-stone-200/70"
            >
              <span className="font-mono tracking-wider text-safe-dark">
                Mã {effectivePairingCode}
              </span>
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-safe" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
              )}
            </button>

            {/* Công tắc Cơ bản / Nghiêm ngặt gọn kiểu iOS */}
            {onProtectionLevelChange ? (
              <div
                className="inline-flex rounded-full bg-stone-100 p-0.5"
                role="group"
                aria-label="Chọn chế độ bảo vệ"
              >
                <button
                  type="button"
                  disabled={isUpdatingMode}
                  onClick={() => void handleProtectionSwitch('BASIC')}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold transition-all ${
                    protectionLevel === 'BASIC'
                      ? 'bg-white text-safe-dark shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Cơ bản
                </button>
                <button
                  type="button"
                  disabled={isUpdatingMode}
                  onClick={() => void handleProtectionSwitch('STRICT')}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold transition-all ${
                    protectionLevel === 'STRICT'
                      ? 'bg-safe text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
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
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-stone-100 text-stone-600 transition-colors hover:bg-stone-200/70 hover:text-safe-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-safe' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Dòng 2: Cam kết Quyền riêng tư tinh tế trong 1 dòng */}
        <div className="mt-2.5 flex items-center gap-2 border-t border-stone-100 pt-2.5 text-[13px] text-stone-600">
          <LockKeyhole className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
          <p className="leading-snug">
            <span className="font-semibold text-stone-800">Cam kết quyền riêng tư:</span> Không
            hiển thị lịch sử tìm kiếm và lướt web thông thường của {effectiveElderName} — chỉ báo
            khi gặp rủi ro cao hoặc khi {effectiveElderName} chủ động nhờ xem giúp.
          </p>
        </div>
      </div>

      {/* 2. HÀNG CHỈ SỐ NGANG TINH TẾ + TIÊU ĐỀ TRUNG TÂM THÔNG BÁO */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-white px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-bold text-stone-900">
            Trung tâm thông báo thời gian thực
          </h3>
          {statusFilter !== 'ALL' ? (
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className="cursor-pointer text-[12px] font-semibold text-safe-dark hover:underline"
            >
              • Xem tất cả ({alerts.length})
            </button>
          ) : null}
        </div>

        {/* 3 chỉ số ngang có thể bấm lọc trực tiếp */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === 'PENDING' ? 'ALL' : 'PENDING'))
            }
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors ${
              statusFilter === 'PENDING'
                ? 'bg-warn-soft text-warn-dark font-semibold'
                : 'bg-stone-100/80 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-warn" aria-hidden="true" />
            <span>Chờ xử lý</span>
            <strong
              className={`font-bold ${
                counts.pending > 0 ? 'text-warn-dark' : 'text-stone-800'
              }`}
            >
              {counts.pending}
            </strong>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === 'CONFIRMED_SCAM' ? 'ALL' : 'CONFIRMED_SCAM'
              )
            }
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors ${
              statusFilter === 'CONFIRMED_SCAM'
                ? 'bg-amber-100 text-amber-900 font-semibold'
                : 'bg-stone-100/80 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            <span>Đã chặn</span>
            <strong className="font-bold text-stone-800">{counts.confirmedScam}</strong>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === 'MARKED_SAFE' ? 'ALL' : 'MARKED_SAFE'
              )
            }
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors ${
              statusFilter === 'MARKED_SAFE'
                ? 'bg-[#CCFBF1] text-safe-dark font-semibold'
                : 'bg-stone-100/80 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-safe" aria-hidden="true" />
            <span>Đã mở khóa</span>
            <strong className="font-bold text-safe-dark">{counts.markedSafe}</strong>
          </button>
        </div>
      </div>

      {/* Toast thông báo vừa nhận cảnh báo Realtime mới */}
      {showNewAlertToast ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-2xl bg-warn-soft px-4 py-2.5 text-[14px] font-semibold text-warn-dark shadow-sm"
        >
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
            <span>Vừa có thông báo mới từ máy {effectiveElderName}!</span>
          </div>
          <button
            type="button"
            onClick={() => setShowNewAlertToast(false)}
            aria-label="Đóng thông báo"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-warn-dark transition hover:bg-white/60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Lỗi thao tác xử lý nếu có */}
      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl bg-warn-soft/80 px-4 py-2.5 text-[13px] font-medium text-warn-dark"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="cursor-pointer font-semibold underline"
          >
            Đóng
          </button>
        </div>
      ) : null}

      {/* 3. KHU VỰC CHÍNH: DANH SÁCH THÔNG BÁO THỜI GIAN THỰC (~70% KHÔNG GIAN) */}
      <div className="flex min-h-[540px] flex-col gap-3.5">
        {isInitialLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Đang tải danh sách thông báo">
            {[1, 2].map((idx) => (
              <div key={idx} className="animate-pulse rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="h-5 w-40 rounded-full bg-stone-200" />
                  <div className="h-4 w-20 rounded-full bg-stone-100" />
                </div>
                <div className="mt-3 h-5 w-3/4 rounded-lg bg-stone-200" />
                <div className="mt-3 h-16 w-full rounded-2xl bg-[#F0FDFA]" />
                <div className="mt-4 flex gap-2">
                  <div className="h-10 w-36 rounded-xl bg-stone-200" />
                  <div className="h-10 w-36 rounded-xl bg-stone-100" />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {!isInitialLoading && fetchError ? (
          <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-warn" aria-hidden="true" />
            <p className="mt-2 text-[15px] font-semibold text-stone-900">
              Chưa thể tải thông báo ngay lúc này
            </p>
            <p className="mt-1 text-[13px] text-stone-500">{fetchError}</p>
            <button
              type="button"
              onClick={() => void fetchAlerts()}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-safe px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-safe-dark"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Thử tải lại
            </button>
          </div>
        ) : null}

        {!isInitialLoading && !fetchError && filteredAlerts.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-3xl bg-white px-6 py-14 text-center shadow-sm">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F0FDFA] text-safe">
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            </div>
            <h4 className="mt-4 text-[17px] font-bold text-stone-900">
              {statusFilter === 'ALL'
                ? `Vùng Xanh của ${effectiveElderName} đang rất bình yên`
                : 'Không có thông báo nào trong mục này'}
            </h4>
            <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-stone-500">
              {statusFilter === 'ALL'
                ? `Khi Chạm Sạch chặn đường link nguy hiểm cao hoặc khi ${effectiveElderName} bấm “Nhờ ${effectiveCompanionName} xem giúp”, thông báo sẽ xuất hiện ngay tại đây.`
                : 'Bạn có thể bấm “Xem tất cả” để xem lại các thông báo gần đây.'}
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

      {/* Modal giả lập Gọi điện cho Mẹ + Teleprompter AI Empathy Script */}
      {activeCallAlert ? (
        <CallElderModal
          key={activeCallAlert.id}
          alert={activeCallAlert}
          elderName={effectiveElderName}
          companionName={effectiveCompanionName}
          onClose={() => setActiveCallAlert(null)}
        />
      ) : null}
    </section>
  );
}

export default CompanionDashboard;
