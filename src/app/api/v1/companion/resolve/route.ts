import { NextResponse, type NextRequest } from 'next/server';
import {
  isDirectInstallerUrl,
  normalizeUrl,
  upsertUrlCache,
} from '@/lib/shield';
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
    const { data, error } = await supabase
      .from(SUPABASE_TABLES.ALERTS)
      .update({ status: body.status })
      .eq('id', alertId)
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('[CleanTap] companion/resolve update error:', error.message);
      return NextResponse.json(
        { error: 'Không thể cập nhật trạng thái cảnh báo lúc này.' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Không tìm thấy bản ghi cảnh báo tương ứng.' },
        { status: 404 }
      );
    }

    // Vòng lặp học từ phản hồi gia đình (Human-in-the-Loop):
    // Nếu target_value là một URL thực tế (và không phải tệp cài đặt .apk/.exe trực tiếp),
    // đồng bộ quyết định Mở khóa / Giữ chặn của người con vào `url_cache`.
    const rawTarget = data.target_value?.trim() || '';
    if (rawTarget && !rawTarget.startsWith('[')) {
      try {
        const { normalizedUrl, parsedUrl } = normalizeUrl(rawTarget);
        if (!isDirectInstallerUrl(parsedUrl)) {
          if (body.status === 'MARKED_SAFE') {
            await upsertUrlCache(normalizedUrl, 'URL', {
              risk_score: 10,
              risk_level: 'LOW',
              category: 'SAFE',
              is_apk_or_malware: false,
              action: 'ALLOW',
              friendly_explanation_elder:
                'Trang web này đã được người đồng hành trong gia đình kiểm tra và xác nhận an toàn cho bác.',
              companion_alert_title: 'Trang web đã được gia đình xác nhận an toàn',
              companion_empathy_tip:
                'Bạn đã đánh dấu trang web này là an toàn cho người thân.',
            });
          } else {
            await upsertUrlCache(normalizedUrl, 'URL', {
              risk_score: Math.max(90, data.risk_score || 90),
              risk_level: 'HIGH',
              category: data.category || 'OTHER_SUSPICIOUS',
              is_apk_or_malware: false,
              action: 'BLOCK_AND_NOTIFY_COMPANION',
              friendly_explanation_elder:
                'Người đồng hành trong gia đình đã xác nhận trang web này không an toàn. Chạm Sạch đã khóa lại để bảo vệ bác.',
              companion_alert_title: data.title,
              companion_empathy_tip:
                data.empathy_tip ||
                'Trang web này đã được giữ chặn theo xác nhận của bạn.',
            });
          }
        }
      } catch {
        // Bỏ qua nếu target_value là từ khóa tìm kiếm văn bản thông thường
      }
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
