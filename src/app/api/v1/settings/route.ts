import type { NextRequest } from 'next/server';
import { FamilyError, familyErrorResponse, familyJson, publicProfile, requireFamily } from '@/lib/family-session';
import { SUPABASE_TABLES } from '@/lib/supabase';
import type { FamilySettingsUpdate, UpdateFamilySettingsRequest } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const family = await requireFamily(request);
    return familyJson({ ...publicProfile(family), role: family.role });
  } catch (error) {
    return familyErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const family = await requireFamily(request, 'COMPANION');
    const body = await request.json().catch(() => null) as UpdateFamilySettingsRequest | null;
    if (!body || Array.isArray(body) || typeof body !== 'object') throw new FamilyError('Dữ liệu cập nhật không hợp lệ.', 400);

    const updates: FamilySettingsUpdate = { updated_at: new Date().toISOString() };
    if (body.protection_level !== undefined) {
      if (body.protection_level !== 'BASIC' && body.protection_level !== 'STRICT') {
        throw new FamilyError('Chế độ bảo vệ không hợp lệ.', 400);
      }
      updates.protection_level = body.protection_level;
    }
    for (const field of ['elder_name', 'companion_name'] as const) {
      if (body[field] === undefined) continue;
      if (typeof body[field] !== 'string' || !body[field].trim() || body[field].trim().length > 48) {
        throw new FamilyError('Tên hiển thị cần có từ 1 đến 48 ký tự.', 400);
      }
      updates[field] = body[field].trim();
    }
    const { data, error } = await family.supabase.from(SUPABASE_TABLES.FAMILY_SETTINGS)
      .update(updates).eq('device_id', family.device_id).eq('companion_token_hash', family.tokenHash)
      .gt('session_expires_at', new Date().toISOString())
      .select('elder_name, companion_name, protection_level, connection_id').maybeSingle();
    if (error) throw error;
    if (!data) throw new FamilyError('Phiên kết nối đã kết thúc.', 401);
    return familyJson(publicProfile({ ...family, ...data }));
  } catch (error) {
    return familyErrorResponse(error);
  }
}
