import type { NextRequest } from 'next/server';
import { FamilyError, familyErrorResponse, familyJson, isUuid, requireFamily } from '@/lib/family-session';
import { SUPABASE_TABLES } from '@/lib/supabase';

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const family = await requireFamily(request, 'ELDER');
    const { id } = await context.params;
    if (!family.connection_id || !isUuid(id)) throw new FamilyError('Cảnh báo không còn trong phiên kết nối này.', 404);
    const { data, error } = await family.supabase.from(SUPABASE_TABLES.ALERTS).select('status')
      .eq('id', id).eq('device_id', family.device_id).eq('connection_id', family.connection_id).maybeSingle();
    if (error) throw error;
    if (!data) throw new FamilyError('Cảnh báo không còn trong phiên kết nối này.', 404);
    return familyJson(data);
  } catch (error) {
    return familyErrorResponse(error);
  }
}
