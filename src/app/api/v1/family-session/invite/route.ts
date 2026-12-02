import type { NextRequest } from 'next/server';
import { createInvite, disconnectFamily, familyErrorResponse } from '@/lib/family-session';
import { enforceRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, 'family', 45, 60_000);
  if (limited) return limited;
  try {
    return await createInvite(request);
  } catch (error) {
    return familyErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    return await disconnectFamily(request);
  } catch (error) {
    return familyErrorResponse(error);
  }
}
