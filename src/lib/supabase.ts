import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types';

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

export const SUPABASE_TABLES = {
  FAMILY_SETTINGS: 'family_settings',
  URL_CACHE: 'url_cache',
  ALERTS: 'alerts',
} as const;

export function createServerSupabaseClient(): SupabaseClient<SupabaseDatabase> {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Thiếu cấu hình máy chủ Supabase.');

  return createClient<SupabaseDatabase>(url.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, ''), key.trim(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
