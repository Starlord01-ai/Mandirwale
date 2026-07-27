// functions/uploads/[[file]].js
// Serves uploaded images stored in Cloudflare R2 or KV fallback.

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const key = url.pathname.slice(1); // e.g. "uploads/1234-temple.jpg"

  // 1. Try fetching from Cloudflare R2 Bucket
  if (env.BUCKET) {
    try {
      const object = await env.BUCKET.get(key);
      if (object) {
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set("Cache-Control", "public, max-age=31536000, immutable");
        return new Response(object.body, { headers });
      }
    } catch (e) { /* fallback to KV */ }
  }

  // 2. Try fetching from Cloudflare KV Namespace
  if (env.STATE_KV) {
    try {
      const raw = await env.STATE_KV.get(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        const bytes = Uint8Array.from(atob(parsed.data), c => c.charCodeAt(0));
        return new Response(bytes, {
          headers: {
            "Content-Type": parsed.contentType || "image/jpeg",
            "Cache-Control": "public, max-age=31536000, immutable"
          }
        });
      }
    } catch (e) { /* image not found */ }
  }

  return new Response("Image not found", { status: 404 });
}
