import type { NextRequest } from 'next/server';
import { FamilyError, familyErrorResponse, familyJson, requireFamily } from '@/lib/family-session';
import { readAlertReceipt, saveFamilyAlert } from '@/lib/family-alerts';
import { enforceRateLimit } from '@/lib/rate-limit';
import type { CompanionHelpRequest, CompanionHelpResponse } from '@/types';

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, 'family', 45, 60_000);
  if (limited) return limited;
  try {
    const family = await requireFamily(request, 'ELDER');
    const body = await request.json().catch(() => null) as CompanionHelpRequest | null;
    const target = typeof body?.target_value === 'string' ? body.target_value.trim() : '';
    if (!target || target.length > 4096) throw new FamilyError('Nội dung cảnh báo không hợp lệ.', 400);
    const receipt = readAlertReceipt(family, body?.receipt, target);
    const alert = await saveFamilyAlert(family, receipt, target);
    return familyJson<CompanionHelpResponse>({ success: true, alert });
  } catch (error) {
    return familyErrorResponse(error);
  }
}
