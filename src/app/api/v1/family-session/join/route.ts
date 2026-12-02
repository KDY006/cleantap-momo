import type { NextRequest } from 'next/server';
import { familyErrorResponse, joinFamily } from '@/lib/family-session';
import { enforceRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, 'family', 45, 60_000);
  if (limited) return limited;
  try {
    return await joinFamily(request);
  } catch (error) {
    return familyErrorResponse(error);
  }
}
