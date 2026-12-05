export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const r2 = env.R2;
  const path = url.pathname.replace(/^\//, ''); // e.g. "uploads/..."

  if (!r2) {
    return new Response('Storage binding not configured', { status: 500 });
  }

  const obj = await r2.get(path);
  if (!obj) {
    return new Response('File not found', { status: 404 });
  }

  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
