import type { NextRequest } from 'next/server';
import { saveVishingAlert } from '@/lib/family-alerts';
import { FamilyError, familyErrorResponse, familyJson, isUuid, requireFamily } from '@/lib/family-session';
import { enforceRateLimit, enforceSameOrigin } from '@/lib/rate-limit';
import { VISHING_SCENARIO_CONFIG } from '@/lib/shield';
import type { VishingAlertRequest, VishingAlertResponse, VishingScenarioKey } from '@/types';

const VALID_SCENARIOS = new Set<VishingScenarioKey>(
  Object.keys(VISHING_SCENARIO_CONFIG) as VishingScenarioKey[]
);

export async function POST(request: NextRequest) {
  const blockedCrossSite = enforceSameOrigin(request);
  if (blockedCrossSite) return blockedCrossSite;

  const limited = enforceRateLimit(request, 'family', 45, 60_000);
  if (limited) return limited;

  try {
    const family = await requireFamily(request, 'ELDER');
    const body = (await request.json().catch(() => null)) as Partial<VishingAlertRequest> | null;
    if (!body?.scenario || !VALID_SCENARIOS.has(body.scenario) || !isUuid(body.request_id)) {
      throw new FamilyError('Thông tin cảnh báo cuộc gọi không hợp lệ.', 400);
    }
    const result: VishingAlertResponse = await saveVishingAlert(family, body.request_id, body.scenario);
    return familyJson(result);
  } catch (error) {
    return familyErrorResponse(error);
  }
}
