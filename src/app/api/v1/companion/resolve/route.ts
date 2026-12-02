import type { NextRequest } from 'next/server';
import { FamilyError, familyErrorResponse, familyJson, isUuid, requireFamily } from '@/lib/family-session';
import { ALERT_COLUMNS } from '@/lib/family-alerts';
import { SUPABASE_TABLES } from '@/lib/supabase';
import type { CompanionResolveRequest, CompanionResolveResponse } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const family = await requireFamily(request, 'COMPANION');
    const body = await request.json().catch(() => null) as CompanionResolveRequest | null;
    if (!isUuid(body?.alert_id) || (body.status !== 'CONFIRMED_SCAM' && body.status !== 'MARKED_SAFE')) {
      throw new FamilyError('Yêu cầu xử lý cảnh báo không hợp lệ.', 400);
    }
    if (!family.connection_id) throw new FamilyError('Phiên kết nối đã kết thúc.', 401);
    const review = family.supabase.from(SUPABASE_TABLES.ALERTS).update({ status: body.status })
      .eq('id', body.alert_id).eq('device_id', family.device_id).eq('connection_id', family.connection_id);
    if (body.status === 'MARKED_SAFE') review.eq('alert_type', 'ELDER_HELP_REQUEST').eq('risk_level', 'MEDIUM');
    const { data, error } = await review.select(ALERT_COLUMNS).maybeSingle();
    if (error) throw error;
    if (!data) throw new FamilyError('Cảnh báo này hiện không thể xử lý theo cách đã chọn.', 409);
    return familyJson<CompanionResolveResponse>({ success: true, alert: data });
  } catch (error) {
    return familyErrorResponse(error);
  }
}
