import { NextResponse, type NextRequest } from 'next/server';
import {
  createServerSupabaseClient,
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
} from '@/lib/supabase';
import type { CompanionAlertsResponse } from '@/types';

export async function GET(request: NextRequest) {
  const deviceIdParam = request.nextUrl.searchParams.get('device_id');
  const deviceId =
    deviceIdParam && deviceIdParam.trim().length > 0
      ? deviceIdParam.trim()
      : DEFAULT_DEVICE_ID;

  try {
    const supabase = createServerSupabaseClient();

    const [alertsResult, settingsResult] = await Promise.all([
      supabase
        .from(SUPABASE_TABLES.ALERTS)
        .select('*')
        .eq('device_id', deviceId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from(SUPABASE_TABLES.FAMILY_SETTINGS)
        .select('*')
        .eq('device_id', deviceId)
        .maybeSingle(),
    ]);

    if (alertsResult.error) {
      console.error(
        '[CleanTap] companion/alerts query error:',
        alertsResult.error.message
      );
      return NextResponse.json(
        { error: 'Không thể tải danh sách cảnh báo lúc này.' },
        { status: 500 }
      );
    }

    if (settingsResult.error) {
      console.warn(
        '[CleanTap] companion/alerts settings warning:',
        settingsResult.error.message
      );
    }

    const responsePayload: CompanionAlertsResponse = {
      alerts: alertsResult.data ?? [],
      settings: settingsResult.data ?? null,
    };

    return NextResponse.json(responsePayload, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error(
      '[CleanTap] companion/alerts exception:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi hệ thống khi tải cảnh báo người đồng hành.' },
      { status: 500 }
    );
  }
}
