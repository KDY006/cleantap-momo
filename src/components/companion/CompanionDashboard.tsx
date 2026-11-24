'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  EyeOff,
  LockKeyhole,
  Radio,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Users,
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

  // Tải danh sách cảnh báo ban đầu khi mount hoặc khi đổi deviceId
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
      }, 5500);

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

              // Tự chuyển bộ lọc về Tất cả nếu đang lọc mục đã xử lý để thấy ngay cảnh báo mới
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

  // Khởi tạo và cập nhật mốc thời gian phía client mỗi 30 giây (tránh Date.now() khi SSR prerender)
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

  // Dọn dẹp các timer toast/highlight khi unmount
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
        // Hoàn tác nếu lỗi mạng/máy chủ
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
      {/* 1. THẺ TRẠNG THÁI BẢO VỆ & HEADER NGƯỜI ĐỒNG HÀNH */}
      <div className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-xs">
        <div className="bg-gradient-to-r from-[#CCFBF1]/55 via-white to-[#FAF9F6] p-4 sm:p-5">
          {/* Hàng nhãn vai trò + trạng thái Realtime + nút làm mới */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#99F6E4] bg-white/90 px-3 py-1 text-xs font-semibold text-[#0F766E]">
              <Users className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
              <span>Người đồng hành tin cậy • {effectiveCompanionName}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Pill trạng thái Supabase Realtime */}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  realtimeStatus === 'SUBSCRIBED'
                    ? 'border-[#99F6E4] bg-[#CCFBF1]/70 text-[#0F766E]'
                    : realtimeStatus === 'ERROR'
                      ? 'border-[#FDBA74] bg-[#FFEDD5] text-[#C2410C]'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    realtimeStatus === 'SUBSCRIBED'
                      ? 'animate-pulse bg-[#0D9488]'
                      : realtimeStatus === 'ERROR'
                        ? 'bg-[#EA580C]'
                        : 'animate-pulse bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                {realtimeStatus === 'SUBSCRIBED'
                  ? 'Realtime đang hoạt động'
                  : 'Đang kết nối...'}
              </span>

              <button
                type="button"
                onClick={() => void fetchAlerts({ silent: true })}
                disabled={isRefreshing}
                aria-label="Làm mới danh sách thông báo"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-[#0D9488]/40 hover:bg-[#FAF9F6] hover:text-[#0F766E] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[#0D9488]' : ''}`}
                  aria-hidden="true"
                />
                Làm mới
              </button>
            </div>
          </div>

          {/* Nội dung chính trạng thái bảo vệ */}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0D9488] text-white shadow-sm">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold leading-snug text-stone-900 sm:text-xl">
                  {effectiveElderName} đang được bảo vệ — Chế độ {modeLabel}
                </h2>
                <p className="mt-0.5 text-xs text-stone-600 sm:text-sm">
                  Tổ tư vấn gia đình luôn sẵn sàng đồng hành cùng {effectiveElderName} trong Vùng Xanh Chạm Sạch.
                </p>
              </div>
            </div>

            {/* Mã ghép đôi gia đình */}
            <button
              type="button"
              onClick={() => void handleCopyPairingCode()}
              title="Nhấn để sao chép mã ghép đôi"
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 self-start rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-left shadow-2xs transition hover:border-[#0D9488]/50 sm:self-center"
            >
              <div>
                <div className="text-[11px] font-medium text-stone-500">
                  Mã ghép đôi gia đình
                </div>
                <div className="font-mono text-sm font-bold tracking-wider text-[#0F766E]">
                  Mã ghép đôi: {effectivePairingCode}
                </div>
              </div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAF9F6] text-stone-500">
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
            </button>
          </div>

          {/* Tùy chọn chuyển chế độ bảo vệ nếu component cha truyền onProtectionLevelChange */}
          {onProtectionLevelChange && (
            <div className="mt-4 flex flex-col gap-2 rounded-xl border border-stone-200/80 bg-white/90 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs text-stone-700">
                <SlidersHorizontal className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-stone-900">Mức độ bảo vệ:</strong>{' '}
                  {protectionLevel === 'STRICT'
                    ? 'Chặn nguy hiểm cao & lọc cả rủi ro trung bình'
                    : 'Chỉ chặn các liên kết nguy hiểm cao'}
                </span>
              </div>

              <div
                className="inline-flex shrink-0 rounded-xl border border-stone-200 bg-[#FAF9F6] p-1"
                role="group"
                aria-label="Chọn chế độ bảo vệ"
              >
                <button
                  type="button"
                  disabled={isUpdatingMode}
                  onClick={() => void handleProtectionSwitch('BASIC')}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    protectionLevel === 'BASIC'
                      ? 'bg-[#0D9488] text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Cơ bản
                </button>
                <button
                  type="button"
                  disabled={isUpdatingMode}
                  onClick={() => void handleProtectionSwitch('STRICT')}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    protectionLevel === 'STRICT'
                      ? 'bg-[#0D9488] text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Nghiêm ngặt
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. THẺ CAM KẾT QUYỀN RIÊNG TƯ (PRIVACY BY DESIGN) */}
      <div className="rounded-2xl border border-[#0D9488]/25 bg-[#CCFBF1]/30 p-4 sm:px-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0D9488] shadow-2xs ring-1 ring-[#0D9488]/15">
            <LockKeyhole className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold tracking-wide text-[#0F766E] uppercase">
                Tôn trọng quyền riêng tư • Privacy by Design
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                <EyeOff className="h-3 w-3 text-[#0D9488]" aria-hidden="true" />
                Không theo dõi lướt web
              </span>
            </div>
            <p className="text-xs leading-relaxed text-stone-800 sm:text-sm">
              Cam kết quyền riêng tư tuyệt đối: Không hiển thị lịch sử tìm kiếm và lướt web thông thường của {effectiveElderName}. Bạn chỉ nhận thông báo khi gặp rủi ro cao hoặc khi {effectiveElderName} chủ động bấm nhờ xem giúp.
            </p>
          </div>
        </div>
      </div>

      {/* 3. BỘ ĐẾM TỔNG QUAN & BỘ LỌC TRẠNG THÁI */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'PENDING' ? 'ALL' : 'PENDING'))
          }
          className={`flex cursor-pointer flex-col items-start rounded-2xl border p-3 text-left transition sm:p-3.5 ${
            statusFilter === 'PENDING'
              ? 'border-[#EA580C] bg-[#FFEDD5]/60 ring-2 ring-[#FFEDD5]'
              : 'border-[#E7E5E4] bg-white hover:border-[#FDBA74]'
          }`}
        >
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 sm:text-xs">
            <BellRing className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
            Chờ xử lý
          </span>
          <span
            className={`mt-1 text-xl font-bold sm:text-2xl ${
              counts.pending > 0 ? 'text-[#EA580C]' : 'text-stone-800'
            }`}
          >
            {counts.pending}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === 'CONFIRMED_SCAM' ? 'ALL' : 'CONFIRMED_SCAM'
            )
          }
          className={`flex cursor-pointer flex-col items-start rounded-2xl border p-3 text-left transition sm:p-3.5 ${
            statusFilter === 'CONFIRMED_SCAM'
              ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-100'
              : 'border-[#E7E5E4] bg-white hover:border-amber-300'
          }`}
        >
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 sm:text-xs">
            <ShieldOff className="h-3.5 w-3.5 text-[#C2410C]" aria-hidden="true" />
            Đã chặn lừa đảo
          </span>
          <span className="mt-1 text-xl font-bold text-stone-900 sm:text-2xl">
            {counts.confirmedScam}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === 'MARKED_SAFE' ? 'ALL' : 'MARKED_SAFE'
            )
          }
          className={`flex cursor-pointer flex-col items-start rounded-2xl border p-3 text-left transition sm:p-3.5 ${
            statusFilter === 'MARKED_SAFE'
              ? 'border-[#0D9488] bg-[#CCFBF1]/50 ring-2 ring-[#CCFBF1]'
              : 'border-[#E7E5E4] bg-white hover:border-[#99F6E4]'
          }`}
        >
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 sm:text-xs">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
            Đã mở khóa an toàn
          </span>
          <span className="mt-1 text-xl font-bold text-[#0F766E] sm:text-2xl">
            {counts.markedSafe}
          </span>
        </button>
      </div>

      {/* Toast thông báo vừa nhận cảnh báo Realtime mới */}
      {showNewAlertToast && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#FDBA74] bg-[#FFEDD5] px-4 py-2.5 text-sm font-semibold text-[#C2410C] shadow-xs"
        >
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 shrink-0 animate-bounce text-[#EA580C]" aria-hidden="true" />
            <span>Vừa có thông báo mới!</span>
          </div>
          <button
            type="button"
            onClick={() => setShowNewAlertToast(false)}
            aria-label="Đóng thông báo"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#C2410C] transition hover:bg-white/60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Lỗi thao tác xử lý nếu có */}
      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[#FDBA74] bg-[#FFEDD5]/70 px-4 py-2.5 text-xs font-medium text-[#C2410C]"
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
      )}

      {/* 4. DANH SÁCH THÔNG BÁO THỜI GIAN THỰC */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-stone-900 sm:text-base">
              Trung tâm thông báo thời gian thực
            </h3>
            <span className="rounded-full bg-stone-200/80 px-2 py-0.5 text-xs font-semibold text-stone-700">
              {filteredAlerts.length}
            </span>
          </div>

          {statusFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className="cursor-pointer text-xs font-semibold text-[#0D9488] hover:underline"
            >
              Xem tất cả ({alerts.length})
            </button>
          )}
        </div>

        {/* Trạng thái đang tải lần đầu */}
        {isInitialLoading && (
          <div className="space-y-3" aria-busy="true" aria-label="Đang tải danh sách thông báo">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-stone-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-44 rounded-full bg-stone-200" />
                  <div className="h-4 w-20 rounded-full bg-stone-100" />
                </div>
                <div className="mt-3 h-5 w-3/4 rounded-lg bg-stone-200" />
                <div className="mt-3 h-16 w-full rounded-xl bg-stone-100" />
                <div className="mt-4 flex gap-2">
                  <div className="h-10 w-36 rounded-xl bg-stone-200" />
                  <div className="h-10 w-36 rounded-xl bg-stone-100" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Trạng thái lỗi tải dữ liệu */}
        {!isInitialLoading && fetchError && (
          <div className="rounded-2xl border border-[#FDBA74] bg-white p-5 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-[#EA580C]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-stone-900">
              Chưa thể tải thông báo ngay lúc này
            </p>
            <p className="mt-1 text-xs text-stone-600">{fetchError}</p>
            <button
              type="button"
              onClick={() => void fetchAlerts()}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Thử tải lại
            </button>
          </div>
        )}

        {/* Trạng thái trống bình yên */}
        {!isInitialLoading && !fetchError && filteredAlerts.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#0D9488]/35 bg-white px-6 py-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#CCFBF1]/60 text-[#0D9488]">
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            </div>
            <h4 className="mt-3 text-base font-bold text-stone-900">
              {statusFilter === 'ALL'
                ? `Vùng Xanh của ${effectiveElderName} đang rất bình yên`
                : 'Không có thông báo nào trong mục này'}
            </h4>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-stone-600 sm:text-sm">
              {statusFilter === 'ALL'
                ? `Khi Chạm Sạch chặn một đường link rủi ro cao hoặc khi ${effectiveElderName} bấm “Nhờ ${effectiveCompanionName} xem giúp”, thông báo sẽ xuất hiện ngay tại đây theo thời gian thực.`
                : 'Bạn có thể chuyển về chế độ Xem tất cả để theo dõi đầy đủ các thông báo gần đây.'}
            </p>
          </div>
        )}

        {/* Danh sách các AlertCard */}
        {!isInitialLoading && !fetchError && filteredAlerts.length > 0 && (
          <div className="flex flex-col gap-3">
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
        )}
      </div>

      {/* Modal giả lập Gọi điện cho Mẹ + Teleprompter AI Empathy Script */}
      {activeCallAlert && (
        <CallElderModal
          key={activeCallAlert.id}
          alert={activeCallAlert}
          elderName={effectiveElderName}
          companionName={effectiveCompanionName}
          onClose={() => setActiveCallAlert(null)}
        />
      )}
    </section>
  );
}

export default CompanionDashboard;
