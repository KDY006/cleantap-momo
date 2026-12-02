import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabaseClient, SUPABASE_TABLES } from '@/lib/supabase';
import type { FamilyProfile, FamilyRole } from '@/types';

const COOKIE_NAME = 'cham_an_tam_family';
const SESSION_MS = 24 * 60 * 60 * 1000;
const INVITE_MS = 10 * 60 * 1000;
const FAMILY_COLUMNS = 'device_id, elder_name, companion_name, protection_level, connection_id, session_expires_at';

export class FamilyError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function familyJson<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function familyErrorResponse(error: unknown) {
  if (error instanceof FamilyError) return familyJson({ error: error.message }, error.status);
  return familyJson({ error: 'Tạm thời chưa kết nối được dịch vụ gia đình. Vui lòng thử lại.' }, 503);
}

function rejectCrossSite(request: NextRequest) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new FamilyError('Yêu cầu cần được gửi từ Chạm An Tâm.', 403);
  }
}

export function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);
}

function randomToken() {
  return randomBytes(32).toString('base64url');
}

function isToken(value: unknown): value is string {
  return typeof value === 'string' && /^[\w-]{43}$/.test(value);
}

async function findSession(request: NextRequest) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!isToken(token)) return null;
  const tokenHash = digest(token);
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from(SUPABASE_TABLES.FAMILY_SETTINGS)
    .select(`${FAMILY_COLUMNS}, elder_token_hash`)
    .or(`elder_token_hash.eq.${tokenHash},companion_token_hash.eq.${tokenHash}`)
    .gt('session_expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!data?.session_expires_at) return null;
  const role: FamilyRole = data.elder_token_hash === tokenHash ? 'ELDER' : 'COMPANION';
  return { ...data, session_expires_at: data.session_expires_at, role, tokenHash, supabase };
}

export async function requireFamily(request: NextRequest, role?: FamilyRole) {
  if (request.method !== 'GET') rejectCrossSite(request);
  const session = await findSession(request);
  if (!session) throw new FamilyError('Hãy bắt đầu phiên bảo vệ hoặc mở lời mời mới.', 401);
  if (role && role !== session.role) throw new FamilyError('Vai trò hiện tại chưa có quyền thực hiện thao tác này.', 403);
  return session;
}

export type FamilySession = Awaited<ReturnType<typeof requireFamily>>;

export function publicProfile(family: Pick<FamilySession, 'elder_name' | 'companion_name' | 'protection_level' | 'connection_id' | 'session_expires_at'>): FamilyProfile {
  return {
    elder_name: family.elder_name,
    companion_name: family.companion_name,
    protection_level: family.protection_level,
    connected: Boolean(family.connection_id),
    expires_at: family.session_expires_at,
  };
}

function setSessionCookie(request: NextRequest, response: NextResponse, token: string, expiresAt: string) {
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const isHttps = request.nextUrl.protocol === 'https:' || forwardedProto === 'https';
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    expires: new Date(expiresAt),
  });
}

export async function startFamily(request: NextRequest) {
  rejectCrossSite(request);
  const existing = await findSession(request);
  if (existing) {
    if (existing.role !== 'ELDER') throw new FamilyError('Hãy mở trang Bố/Mẹ trên một thiết bị hoặc trình duyệt khác.', 409);
    return familyJson(publicProfile(existing));
  }
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_MS).toISOString();
  const { error } = await createServerSupabaseClient().from(SUPABASE_TABLES.FAMILY_SETTINGS).insert({
    device_id: randomUUID(),
    elder_name: 'Bố/Mẹ',
    companion_name: 'Người thân',
    protection_level: 'STRICT',
    elder_token_hash: digest(token),
    session_expires_at: expiresAt,
  });
  if (error) throw error;
  const response = familyJson<FamilyProfile>({
    elder_name: 'Bố/Mẹ', companion_name: 'Người thân', protection_level: 'STRICT', connected: false,
    expires_at: expiresAt,
  }, 201);
  setSessionCookie(request, response, token, expiresAt);
  return response;
}

export async function createInvite(request: NextRequest) {
  const family = await requireFamily(request, 'ELDER');
  const token = randomToken();
  const expiresAt = new Date(Math.min(Date.now() + INVITE_MS, Date.parse(family.session_expires_at))).toISOString();
  const { data, error } = await family.supabase.from(SUPABASE_TABLES.FAMILY_SETTINGS)
    .update({ invite_hash: digest(token), invite_expires_at: expiresAt })
    .eq('device_id', family.device_id)
    .is('connection_id', null)
    .select('device_id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new FamilyError('Gia đình đã có người đồng hành. Hãy ngắt kết nối trước khi mời người khác.', 409);
  return familyJson({ path: `/companion#invite=${token}`, expires_at: expiresAt });
}

export async function joinFamily(request: NextRequest) {
  rejectCrossSite(request);
  const body = await request.json().catch(() => null) as { invite?: unknown } | null;
  if (!isToken(body?.invite)) throw new FamilyError('Lời mời này không hợp lệ.', 400);
  const existing = await findSession(request);
  if (existing?.role === 'ELDER') throw new FamilyError('Hãy mở lời mời trên máy của người đồng hành hoặc trong cửa sổ riêng.', 409);
  if (existing) throw new FamilyError('Thiết bị này đang kết nối một phiên. Hãy mở lời mời trong cửa sổ riêng.', 409);

  const token = randomToken();
  const now = new Date().toISOString();
  const { data, error } = await createServerSupabaseClient().from(SUPABASE_TABLES.FAMILY_SETTINGS)
    .update({
      invite_hash: null,
      invite_expires_at: null,
      companion_token_hash: digest(token),
      connection_id: randomUUID(),
    })
    .eq('invite_hash', digest(body.invite))
    .is('connection_id', null)
    .gt('invite_expires_at', now)
    .gt('session_expires_at', now)
    .select(FAMILY_COLUMNS)
    .maybeSingle();
  if (error) throw error;
  if (!data?.session_expires_at) throw new FamilyError('Lời mời đã hết hạn, được dùng hoặc đã thu hồi. Hãy xin một lời mời mới.', 410);
  const response = familyJson(publicProfile({ ...data, session_expires_at: data.session_expires_at }));
  setSessionCookie(request, response, token, data.session_expires_at);
  return response;
}

export async function disconnectFamily(request: NextRequest) {
  const family = await requireFamily(request, 'ELDER');
  const { error } = await family.supabase.from(SUPABASE_TABLES.FAMILY_SETTINGS)
    .update({ connection_id: null, companion_token_hash: null, invite_hash: null, invite_expires_at: null, protection_level: 'STRICT' })
    .eq('device_id', family.device_id);
  if (error) throw error;
  return familyJson(publicProfile({ ...family, connection_id: null, protection_level: 'STRICT' }));
}
