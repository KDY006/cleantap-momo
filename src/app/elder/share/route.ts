export async function POST(request: Request) {
  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim();
  const proto =
    request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
    new URL(request.url).protocol.replace(':', '');
  const target = new URL('/elder', host ? `${proto}://${host}` : request.url);
  try {
    const data = await request.formData();
    const payload = new URLSearchParams();
    for (const name of ['url', 'text', 'title']) {
      const value = data.get(name);
      if (typeof value === 'string' && value.trim() && value.length <= 4096) {
        payload.set(name, value.trim());
      }
    }
    target.hash = payload.toString();
  } catch {
    return new Response('Dữ liệu chia sẻ không hợp lệ.', { status: 400 });
  }
  return Response.redirect(target, 303);
}
