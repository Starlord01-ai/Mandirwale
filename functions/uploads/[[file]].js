// functions/uploads/[[file]].js — Serve R2 / KV Uploaded Images

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const filename = url.pathname.replace(/^\/uploads\/?/, '');

  if (!filename) {
    return new Response('File not specified', { status: 400 });
  }

  try {
    // 1. Try R2 Bucket
    if (env.BUCKET) {
      const object = await env.BUCKET.get(`uploads/${filename}`);
      if (object) {
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set('etag', object.httpEtag);
        headers.set('Cache-Control', 'public, max-age=31536000, immutable');
        headers.set('Access-Control-Allow-Origin', '*');
        return new Response(object.body, { headers });
      }
    }

    // 2. Try KV Fallback
    if (env.STATE_KV) {
      const base64Str = await env.STATE_KV.get(`uploads_${filename}`);
      if (base64Str) {
        const binary = atob(base64Str);
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
        return new Response(bytes, {
          headers: {
            'Content-Type': 'image/webp',
            'Cache-Control': 'public, max-age=31536000, immutable',
            'Access-Control-Allow-Origin': '*'
          }
        });
      }
    }

    return new Response('File not found', { status: 404 });
  } catch (err) {
    return new Response(`Upload serve error: ${err.message}`, { status: 500 });
  }
}
