import { NextResponse, type NextRequest } from 'next/server';
import {
  createServerSupabaseClient,
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
} from '@/lib/supabase';
import type {
  FamilySettingsInsert,
  FamilySettingsRow,
  FamilySettingsUpdate,
  ProtectionLevel,
  UpdateFamilySettingsRequest,
} from '@/types';

const DEFAULT_SETTINGS_VALUES = {
  elder_name: 'Mẹ',
  companion_name: 'Minh (Con trai)',
  pairing_code: '886622',
  protection_level: 'STRICT' as ProtectionLevel,
};

function isValidProtectionLevel(value: unknown): value is ProtectionLevel {
  return value === 'BASIC' || value === 'STRICT';
}

export async function GET(request: NextRequest) {
  const deviceIdParam = request.nextUrl.searchParams.get('device_id');
  const deviceId =
    deviceIdParam && deviceIdParam.trim().length > 0
      ? deviceIdParam.trim()
      : DEFAULT_DEVICE_ID;

  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from(SUPABASE_TABLES.FAMILY_SETTINGS)
      .select('*')
      .eq('device_id', deviceId)
      .maybeSingle();

    if (error) {
      console.error('[CleanTap] settings GET error:', error.message);
      return NextResponse.json(
        { error: 'Không thể tải cấu hình bảo vệ gia đình.' },
        { status: 500 }
      );
    }

    if (data) {
      return NextResponse.json<FamilySettingsRow>(data, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    // Tự khởi tạo bản ghi mặc định nếu device_id chưa có trong family_settings
    const seedPayload: FamilySettingsInsert = {
      device_id: deviceId,
      ...DEFAULT_SETTINGS_VALUES,
      updated_at: new Date().toISOString(),
    };

    const { data: created, error: insertError } = await supabase
      .from(SUPABASE_TABLES.FAMILY_SETTINGS)
      .upsert(seedPayload, { onConflict: 'device_id' })
      .select('*')
      .single();

    if (insertError || !created) {
      console.error(
        '[CleanTap] settings default seed error:',
        insertError?.message
      );
      return NextResponse.json(
        { error: 'Không thể khởi tạo cấu hình bảo vệ gia đình.' },
        { status: 500 }
      );
    }

    return NextResponse.json<FamilySettingsRow>(created, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error(
      '[CleanTap] settings GET exception:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi hệ thống khi đọc cấu hình gia đình.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  let body: Partial<UpdateFamilySettingsRequest>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json(
        { error: 'Dữ liệu cập nhật không hợp lệ.' },
        { status: 400 }
      );
    }
    body = parsed as Partial<UpdateFamilySettingsRequest>;
  } catch {
    return NextResponse.json(
      { error: 'Không thể đọc dữ liệu JSON từ yêu cầu.' },
      { status: 400 }
    );
  }

  const deviceId =
    typeof body.device_id === 'string' && body.device_id.trim().length > 0
      ? body.device_id.trim()
      : DEFAULT_DEVICE_ID;

  if (
    body.protection_level !== undefined &&
    !isValidProtectionLevel(body.protection_level)
  ) {
    return NextResponse.json(
      {
        error:
          'Mức độ bảo vệ không hợp lệ. Chỉ chấp nhận BASIC hoặc STRICT.',
      },
      { status: 400 }
    );
  }

  const updateFields: FamilySettingsUpdate = {
    updated_at: new Date().toISOString(),
  };

  if (body.protection_level !== undefined) {
    updateFields.protection_level = body.protection_level;
  }
  if (typeof body.elder_name === 'string' && body.elder_name.trim().length > 0) {
    updateFields.elder_name = body.elder_name.trim();
  }
  if (
    typeof body.companion_name === 'string' &&
    body.companion_name.trim().length > 0
  ) {
    updateFields.companion_name = body.companion_name.trim();
  }
  if (
    typeof body.pairing_code === 'string' &&
    body.pairing_code.trim().length > 0
  ) {
    updateFields.pairing_code = body.pairing_code.trim();
  }

  try {
    const supabase = createServerSupabaseClient();

    // Cập nhật bản ghi hiện có trước để phát sự kiện UPDATE trên Supabase Realtime
    const { data: updated, error: updateError } = await supabase
      .from(SUPABASE_TABLES.FAMILY_SETTINGS)
      .update(updateFields)
      .eq('device_id', deviceId)
      .select('*')
      .maybeSingle();

    if (updateError) {
      console.error('[CleanTap] settings PATCH error:', updateError.message);
      return NextResponse.json(
        { error: 'Không thể cập nhật cấu hình bảo vệ gia đình.' },
        { status: 500 }
      );
    }

    if (updated) {
      return NextResponse.json<FamilySettingsRow>(updated, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    // Nếu thiết bị chưa có bản ghi, tạo mới kèm các giá trị yêu cầu
    const insertPayload: FamilySettingsInsert = {
      device_id: deviceId,
      elder_name: updateFields.elder_name ?? DEFAULT_SETTINGS_VALUES.elder_name,
      companion_name:
        updateFields.companion_name ?? DEFAULT_SETTINGS_VALUES.companion_name,
      pairing_code:
        updateFields.pairing_code ?? DEFAULT_SETTINGS_VALUES.pairing_code,
      protection_level:
        updateFields.protection_level ??
        DEFAULT_SETTINGS_VALUES.protection_level,
      updated_at: updateFields.updated_at,
    };

    const { data: created, error: insertError } = await supabase
      .from(SUPABASE_TABLES.FAMILY_SETTINGS)
      .upsert(insertPayload, { onConflict: 'device_id' })
      .select('*')
      .single();

    if (insertError || !created) {
      console.error(
        '[CleanTap] settings PATCH upsert error:',
        insertError?.message
      );
      return NextResponse.json(
        { error: 'Không thể lưu cấu hình bảo vệ gia đình.' },
        { status: 500 }
      );
    }

    return NextResponse.json<FamilySettingsRow>(created, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error(
      '[CleanTap] settings PATCH exception:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi hệ thống khi cập nhật cấu hình gia đình.' },
      { status: 500 }
    );
  }
}
