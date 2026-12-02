'use client';

import { useEffect } from 'react';

export class FamilyRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function familyRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const timeout = AbortSignal.timeout(15_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const response = await fetch(`/api/v1/${path}`, {
    ...options, signal, cache: 'no-store',
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new FamilyRequestError(data?.error || 'Dịch vụ tạm gián đoạn. Vui lòng thử lại.', response.status);
  }
  return data as T;
}

export function messageFor(error: unknown, fallback: string) {
  return error instanceof FamilyRequestError ? error.message : fallback;
}

export function useVisiblePolling(load: (signal: AbortSignal) => Promise<void>, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let request: AbortController | undefined;
    let active = true;
    const run = async () => {
      if (!active || document.hidden || request) return;
      clearTimeout(timer);
      const controller = new AbortController();
      request = controller;
      try {
        await load(controller.signal);
      } finally {
        request = undefined;
        if (active && !document.hidden) timer = setTimeout(() => void run(), 3000);
      }
    };
    timer = setTimeout(() => void run(), 0);
    window.addEventListener('focus', run);
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', run);
    return () => {
      active = false;
      clearTimeout(timer);
      request?.abort();
      window.removeEventListener('focus', run);
      window.removeEventListener('online', run);
      document.removeEventListener('visibilitychange', run);
    };
  }, [enabled, load]);
}
