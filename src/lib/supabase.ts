import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types';

/**
 * Chuyển đổi các interface Row/Insert/Update sang mapped type tương thích
 * `Record<string, unknown>` của `@supabase/postgrest-js` v2.119+ mà vẫn giữ 100%
 * nguồn chân lý từ `Database` trong `@/types`.
 */
type AsRecord<T> = { [K in keyof T]: T[K] };

export type SupabaseDatabase = {
  public: {
    Tables: {
      [K in keyof Database['public']['Tables']]: {
        Row: AsRecord<Database['public']['Tables'][K]['Row']>;
        Insert: AsRecord<Database['public']['Tables'][K]['Insert']>;
        Update: AsRecord<Database['public']['Tables'][K]['Update']>;
        Relationships: Database['public']['Tables'][K]['Relationships'];
      };
    };
    Views: Database['public']['Views'];
    Functions: Database['public']['Functions'];
    Enums: Database['public']['Enums'];
    CompositeTypes: Database['public']['CompositeTypes'];
  };
};

/** Device ID mặc định đã seed sẵn trong bảng family_settings (Mục 8.2 PRD) */
export const DEFAULT_DEVICE_ID = 'demo-elder-device-01';

/** Tên 3 bảng đã khởi tạo trên Supabase */
export const SUPABASE_TABLES = {
  FAMILY_SETTINGS: 'family_settings',
  URL_CACHE: 'url_cache',
  ALERTS: 'alerts',
} as const;

/**
 * Chuẩn hóa URL gốc của Supabase project.
 * Tự động loại bỏ đuôi `/rest/v1/` hoặc `/` dư thừa để đảm bảo cả REST API và Realtime WebSocket hoạt động ổn định.
 */
export function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

/**
 * Đọc biến môi trường Supabase.
 * Ưu tiên NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (chuẩn mới của Supabase) và fallback sang NEXT_PUBLIC_SUPABASE_ANON_KEY.
 */
function getSupabaseConfig(): { url: string; apiKey: string } {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!rawUrl || !apiKey) {
    throw new Error(
      'Thiếu biến môi trường Supabase: cần cấu hình NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (hoặc NEXT_PUBLIC_SUPABASE_ANON_KEY).'
    );
  }

  return {
    url: normalizeSupabaseUrl(rawUrl),
    apiKey: apiKey.trim(),
  };
}

let browserSupabaseClient: SupabaseClient<SupabaseDatabase> | null = null;

/**
 * Supabase client dạng singleton dùng trên trình duyệt (Client Components & Realtime Subscriptions).
 */
export function getSupabaseClient(): SupabaseClient<SupabaseDatabase> {
  if (!browserSupabaseClient) {
    const { url, apiKey } = getSupabaseConfig();
    browserSupabaseClient = createClient<SupabaseDatabase>(url, apiKey, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return browserSupabaseClient;
}

/**
 * Supabase client không lưu session, dùng cho Next.js API Routes / Server Components.
 */
export function createServerSupabaseClient(): SupabaseClient<SupabaseDatabase> {
  const { url, apiKey } = getSupabaseConfig();
  return createClient<SupabaseDatabase>(url, apiKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
