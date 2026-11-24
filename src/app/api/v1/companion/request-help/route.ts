import { NextResponse, type NextRequest } from 'next/server';
import {
  createServerSupabaseClient,
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
} from '@/lib/supabase';
import type {
  AlertInsert,
  CompanionHelpRequest,
  CompanionHelpResponse,
  RiskLevel,
} from '@/types';

function isValidRiskLevel(value: unknown): value is RiskLevel {
  return value === 'LOW' || value === 'MEDIUM' || value === 'HIGH';
}

export async function POST(request: NextRequest) {
  let body: Partial<CompanionHelpRequest>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json(
        { error: 'Dữ liệu gửi lên không hợp lệ.' },
        { status: 400 }
      );
    }
    body = parsed as Partial<CompanionHelpRequest>;
  } catch {
    return NextResponse.json(
      { error: 'Không thể đọc dữ liệu JSON từ yêu cầu.' },
      { status: 400 }
    );
  }

  if (typeof body.target_value !== 'string' || !body.target_value.trim()) {
    return NextResponse.json(
      { error: 'Thiếu nội dung cần nhờ người đồng hành xem giúp (target_value).' },
      { status: 400 }
    );
  }

  const deviceId =
    typeof body.device_id === 'string' && body.device_id.trim().length > 0
      ? body.device_id.trim()
      : DEFAULT_DEVICE_ID;
  const targetValue = body.target_value.trim();
  const riskLevel: RiskLevel = isValidRiskLevel(body.risk_level)
    ? body.risk_level
    : 'MEDIUM';
  const riskScore =
    typeof body.risk_score === 'number' && Number.isFinite(body.risk_score)
      ? Math.max(0, Math.min(100, Math.round(body.risk_score)))
      : riskLevel === 'HIGH'
        ? 85
        : riskLevel === 'LOW'
          ? 20
          : 60;
  const category =
    typeof body.category === 'string' && body.category.trim().length > 0
      ? body.category.trim().toUpperCase()
      : 'OTHER_SUSPICIOUS';

  const defaultTitle =
    body.input_type === 'SEARCH'
      ? 'Bác vừa chủ động nhờ bạn xem giúp một nội dung tìm kiếm lạ'
      : 'Bác vừa chủ động nhờ bạn xem giúp một đường link lạ';

  const title =
    typeof body.title === 'string' && body.title.trim().length > 0
      ? body.title.trim()
      : defaultTitle;

  const empathyTip =
    typeof body.empathy_tip === 'string' && body.empathy_tip.trim().length > 0
      ? body.empathy_tip.trim()
      : 'Bác đã rất cẩn thận chủ động bấm nhờ bạn kiểm tra trước khi tiếp tục. Bạn hãy gọi điện khen bác và cùng bác xem lại thật nhẹ nhàng nhé.';

  const payload: AlertInsert = {
    device_id: deviceId,
    alert_type: 'ELDER_HELP_REQUEST',
    target_value: targetValue,
    risk_score: riskScore,
    risk_level: riskLevel,
    category,
    title,
    empathy_tip: empathyTip,
    status: 'PENDING',
  };

  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from(SUPABASE_TABLES.ALERTS)
      .insert(payload)
      .select('*')
      .single();

    if (error || !data) {
      console.error('[CleanTap] request-help insert error:', error?.message);
      return NextResponse.json(
        { error: 'Không thể gửi yêu cầu hỗ trợ sang người đồng hành lúc này.' },
        { status: 500 }
      );
    }

    const responsePayload: CompanionHelpResponse = {
      success: true,
      alert: data,
    };

    return NextResponse.json(responsePayload, {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error(
      '[CleanTap] request-help exception:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi hệ thống khi gửi yêu cầu nhờ xem giúp.' },
      { status: 500 }
    );
  }
}
