import { createHmac, timingSafeEqual } from 'node:crypto';
import { digest, FamilyError, type FamilySession } from '@/lib/family-session';
import { VISHING_SCENARIO_CONFIG } from '@/lib/shield';
import { SUPABASE_TABLES } from '@/lib/supabase';
import type { AIAnalysisResult, AlertRow, InputType, VishingScenarioKey } from '@/types';

export const ALERT_COLUMNS = 'id, device_id, alert_type, target_value, risk_score, risk_level, category, title, empathy_tip, status, created_at';

interface AlertReceipt {
  familyId: string;
  connectionId: string | null;
  expiresAt: number;
  requestId: string;
  type: InputType;
  targetDigest: string;
  level: 'MEDIUM' | 'HIGH';
  score: number;
  category: string;
}

function sign(value: string) {
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('Thiếu khóa máy chủ.');
  return createHmac('sha256', key.trim()).update('cham-an-tam:alert:v1:').update(value).digest();
}

function makeReceipt(family: FamilySession, requestId: string, type: InputType, target: string, analysis: AIAnalysisResult): AlertReceipt {
  return {
    familyId: family.device_id,
    connectionId: family.connection_id,
    expiresAt: Date.now() + 30 * 60 * 1000,
    requestId,
    type,
    targetDigest: digest(target),
    level: analysis.risk_level === 'HIGH' ? 'HIGH' : 'MEDIUM',
    score: analysis.risk_score,
    category: analysis.category.slice(0, 64),
  };
}

function encodeReceipt(receipt: AlertReceipt) {
  const payload = Buffer.from(JSON.stringify(receipt)).toString('base64url');
  return `${payload}.${sign(payload).toString('base64url')}`;
}

export function readAlertReceipt(family: FamilySession, encoded: unknown, target: string): AlertReceipt {
  if (typeof encoded !== 'string' || encoded.length > 1600 || !/^[\w-]+\.[\w-]{43}$/.test(encoded)) {
    throw new FamilyError('Hãy kiểm tra lại nội dung trước khi gửi cảnh báo.', 400);
  }
  const [payload, signature] = encoded.split('.');
  if (!timingSafeEqual(Buffer.from(signature, 'base64url'), sign(payload))) {
    throw new FamilyError('Hãy kiểm tra lại nội dung trước khi gửi cảnh báo.', 400);
  }
  const receipt = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AlertReceipt;
  if (receipt.expiresAt <= Date.now() || receipt.familyId !== family.device_id || receipt.targetDigest !== digest(target)) {
    throw new FamilyError('Kết quả kiểm tra đã hết hạn hoặc đã thay đổi. Hãy kiểm tra lại trước khi gửi.', 409);
  }
  if (receipt.connectionId && receipt.connectionId !== family.connection_id) {
    throw new FamilyError('Kết nối gia đình đã thay đổi. Hãy kiểm tra lại trước khi gửi.', 409);
  }
  return receipt;
}

function safeTargetValue(type: InputType, target: string, high: boolean): string {
  if (type === 'URL') {
    try {
      return new URL(target).origin;
    } catch {
      return target.trim().slice(0, 120);
    }
  }
  if (high) return 'Nội dung có dấu hiệu lừa đảo';
  return target.trim().replace(/\s+/g, ' ').replace(/\d{4,}/g, '…').slice(0, 180);
}

async function upsertIdempotentAlert(
  family: FamilySession,
  params: {
    requestId: string;
    targetDigest: string;
    alertType: 'HIGH_RISK_BLOCKED' | 'ELDER_HELP_REQUEST';
    targetValue: string;
    riskScore: number;
    riskLevel: 'MEDIUM' | 'HIGH';
    category: string;
    title: string;
    empathyTip: string;
  }
): Promise<AlertRow> {
  if (!family.connection_id) throw new FamilyError('Hãy kết nối một người thân trước khi gửi cảnh báo.', 409);

  const { data, error } = await family.supabase.from(SUPABASE_TABLES.ALERTS)
    .upsert({
      device_id: family.device_id,
      connection_id: family.connection_id,
      request_id: params.requestId,
      target_digest: params.targetDigest,
      alert_type: params.alertType,
      target_value: params.targetValue,
      risk_score: params.riskScore,
      risk_level: params.riskLevel,
      category: params.category,
      title: params.title,
      empathy_tip: params.empathyTip,
      status: 'PENDING',
    }, { onConflict: 'device_id,connection_id,request_id', ignoreDuplicates: true })
    .select(ALERT_COLUMNS)
    .maybeSingle();
  if (error) throw error;
  if (data) return data;

  const existing = await family.supabase.from(SUPABASE_TABLES.ALERTS).select(ALERT_COLUMNS)
    .eq('device_id', family.device_id)
    .eq('connection_id', family.connection_id)
    .eq('request_id', params.requestId)
    .eq('target_digest', params.targetDigest)
    .eq('risk_level', params.riskLevel)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (!existing.data) throw new FamilyError('Yêu cầu đã được dùng cho một kết quả khác. Hãy kiểm tra lại.', 409);
  return existing.data;
}

export async function saveFamilyAlert(family: FamilySession, receipt: AlertReceipt, target: string): Promise<AlertRow> {
  const high = receipt.level === 'HIGH';
  return upsertIdempotentAlert(family, {
    requestId: receipt.requestId,
    targetDigest: receipt.targetDigest,
    alertType: high ? 'HIGH_RISK_BLOCKED' : 'ELDER_HELP_REQUEST',
    targetValue: safeTargetValue(receipt.type, target, high),
    riskScore: receipt.score,
    riskLevel: receipt.level,
    category: receipt.category,
    title: high ? 'Chạm An Tâm đã chặn nội dung nguy hiểm' : 'Bố/Mẹ nhờ xem nội dung đáng ngờ',
    empathyTip: high
      ? 'Hỏi thăm Bố/Mẹ và nhắc giữ kín mã OTP, mật khẩu và thông tin tài khoản.'
      : 'Hãy khen Bố/Mẹ đã thận trọng và cùng kiểm tra nguồn gửi trước khi quyết định.',
  });
}

export async function saveVishingAlert(family: FamilySession, requestId: string, scenario: VishingScenarioKey) {
  const config = VISHING_SCENARIO_CONFIG[scenario];
  if (!family.connection_id) {
    return { success: true, alert_created: false, alert_delivery: 'UNPAIRED' as const };
  }
  try {
    const alert = await upsertIdempotentAlert(family, {
      requestId,
      targetDigest: digest(`vishing:${scenario}`),
      alertType: 'HIGH_RISK_BLOCKED',
      targetValue: config.targetSummary,
      riskScore: 96,
      riskLevel: 'HIGH',
      category: 'VISHING_CALL_SCAM',
      title: config.alertTitle,
      empathyTip: config.empathyTip,
    });
    return { success: true, alert_created: true, alert_delivery: 'SENT' as const, alert_id: alert.id };
  } catch {
    return { success: false, alert_created: false, alert_delivery: 'FAILED' as const };
  }
}

export async function findCompanionApprovedUrlAlert(
  family: FamilySession,
  normalizedUrl: string
): Promise<string | null> {
  if (!family.connection_id) return null;
  try {
    const { data, error } = await family.supabase
      .from(SUPABASE_TABLES.ALERTS)
      .select('id')
      .eq('device_id', family.device_id)
      .eq('connection_id', family.connection_id)
      .eq('target_digest', digest(normalizedUrl))
      .eq('alert_type', 'ELDER_HELP_REQUEST')
      .eq('risk_level', 'MEDIUM')
      .eq('status', 'MARKED_SAFE')
      .limit(1)
      .maybeSingle();
    if (error) return null;
    return data?.id ?? null;
  } catch {
    return null;
  }
}

export async function analysisAlertFields(
  family: FamilySession, requestId: string, type: InputType, target: string, analysis: AIAnalysisResult
) {
  if (analysis.risk_level === 'LOW') return { alert_created: false };
  const receipt = makeReceipt(family, requestId, type, target, analysis);
  if (receipt.level === 'MEDIUM') return { alert_created: false, alert_receipt: encodeReceipt(receipt) };
  if (!family.connection_id) return { alert_created: false, alert_delivery: 'UNPAIRED' as const };
  try {
    const alert = await saveFamilyAlert(family, receipt, target);
    return { alert_created: true, alert_delivery: 'SENT' as const, alert_id: alert.id };
  } catch {
    return { alert_created: false, alert_delivery: 'FAILED' as const, alert_receipt: encodeReceipt(receipt) };
  }
}
