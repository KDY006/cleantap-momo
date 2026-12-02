import type { NextRequest } from 'next/server';
import { FamilyError, familyErrorResponse, familyJson, publicProfile, requireFamily } from '@/lib/family-session';
import { ALERT_COLUMNS } from '@/lib/family-alerts';
import { SUPABASE_TABLES } from '@/lib/supabase';
import type { CompanionAlertsResponse } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const family = await requireFamily(request, 'COMPANION');
    const connectionId = family.connection_id;
    if (!connectionId) throw new FamilyError('Phiên kết nối đã kết thúc.', 401);
    const feed = () => family.supabase.from(SUPABASE_TABLES.ALERTS).select(ALERT_COLUMNS)
      .eq('device_id', family.device_id).eq('connection_id', connectionId)
      .order('created_at', { ascending: false });
    const [pending, resolved] = await Promise.all([
      feed().eq('status', 'PENDING').limit(30),
      feed().neq('status', 'PENDING').limit(30),
    ]);
    if (pending.error) throw pending.error;
    if (resolved.error) throw resolved.error;
    return familyJson<CompanionAlertsResponse>({
      alerts: [...new Map([...pending.data, ...resolved.data].map((alert) => [alert.id, alert])).values()],
      settings: publicProfile(family),
    });
  } catch (error) {
    return familyErrorResponse(error);
  }
}
