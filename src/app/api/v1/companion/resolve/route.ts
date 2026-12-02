import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabaseClient, SUPABASE_TABLES } from '@/lib/supabase';
import type {
  CompanionResolveRequest,
  CompanionResolveResponse,
} from '@/types';

export async function POST(request: NextRequest) {
  let body: Partial<CompanionResolveRequest>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json(
        { error: 'Dữ liệu gửi lên không hợp lệ.' },
        { status: 400 }
      );
    }
    body = parsed as Partial<CompanionResolveRequest>;
  } catch {
    return NextResponse.json(
      { error: 'Không thể đọc dữ liệu JSON từ yêu cầu.' },
      { status: 400 }
    );
  }

  const alertId =
    typeof body.alert_id === 'string' ? body.alert_id.trim() : '';
  if (!alertId) {
    return NextResponse.json(
      { error: 'Thiếu mã cảnh báo (alert_id).' },
      { status: 400 }
    );
  }

  if (body.status !== 'CONFIRMED_SCAM' && body.status !== 'MARKED_SAFE') {
    return NextResponse.json(
      {
        error:
          'Trạng thái xử lý không hợp lệ. Chỉ chấp nhận CONFIRMED_SCAM hoặc MARKED_SAFE.',
      },
      { status: 400 }
    );
  }

  try {
    const supabase = createServerSupabaseClient();
    const update = supabase
      .from(SUPABASE_TABLES.ALERTS)
      .update({ status: body.status })
      .eq('id', alertId);
    if (body.status === 'MARKED_SAFE') {
      update.eq('alert_type', 'ELDER_HELP_REQUEST').eq('risk_level', 'MEDIUM');
    }
    const { data, error } = await update.select('*').maybeSingle();

    if (error) {
      console.error('[CleanTap] companion/resolve update error:', error.message);
      return NextResponse.json(
        { error: 'Không thể cập nhật trạng thái cảnh báo lúc này.' },
        { status: 500 }
      );
    }

    if (!data) {
      if (body.status === 'MARKED_SAFE') {
        const { data: existing } = await supabase
          .from(SUPABASE_TABLES.ALERTS)
          .select('id')
          .eq('id', alertId)
          .maybeSingle();
        if (existing) {
          return NextResponse.json({ error: 'Chỉ nội dung nghi vấn được gửi nhờ mới có thể mở khóa.' }, { status: 409 });
        }
      }
      return NextResponse.json({ error: 'Không tìm thấy bản ghi cảnh báo tương ứng.' }, { status: 404 });
    }

    const responsePayload: CompanionResolveResponse = {
      success: true,
      alert: data,
    };

    return NextResponse.json(responsePayload, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error(
      '[CleanTap] companion/resolve exception:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi hệ thống khi xử lý cảnh báo.' },
      { status: 500 }
    );
  }
}
