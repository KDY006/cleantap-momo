export async function POST(request: Request) {
  const target = new URL('/elder', request.url);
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
