import type { NextRequest } from 'next/server';
import { familyErrorResponse, familyJson, requireFamily } from '@/lib/family-session';
import { SUPABASE_TABLES } from '@/lib/supabase';
import type { ElderAlertsResponse, ElderRecentAlert } from '@/types';

const ELDER_ALERT_COLUMNS = 'id, alert_type, target_value, risk_score, risk_level, category, title, status, created_at';

export async function GET(request: NextRequest) {
  try {
    const family = await requireFamily(request, 'ELDER');
    if (!family.connection_id) {
      return familyJson<ElderAlertsResponse>({ alerts: [] });
    }
    const { data, error } = await family.supabase
      .from(SUPABASE_TABLES.ALERTS)
      .select(ELDER_ALERT_COLUMNS)
      .eq('device_id', family.device_id)
      .eq('connection_id', family.connection_id)
      .order('created_at', { ascending: false })
      .limit(10);
    if (error) throw error;
    return familyJson<ElderAlertsResponse>({ alerts: (data ?? []) as ElderRecentAlert[] });
  } catch (error) {
    return familyErrorResponse(error);
  }
}
