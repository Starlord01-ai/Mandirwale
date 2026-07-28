// functions/api/[[path]].js — Serverless API Handler with R2/KV Dual Engine & Fail-Safe Error Boundaries

export async function onRequest(context) {
  const { request, env } = context;

  // Global CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');

    // ── 1. GET /api/admin/diagnostics ──────────────────────────────────────────
    if (path === 'admin/diagnostics') {
      const r2Bound = !!env.BUCKET;
      const kvBound = !!env.STATE_KV;
      let activeStorageEngine = 'Local Browser IndexedDB Fallback';

      if (r2Bound) activeStorageEngine = 'Cloudflare R2 Bucket (BUCKET)';
      else if (kvBound) activeStorageEngine = 'Cloudflare KV Namespace (STATE_KV)';

      return jsonResponse({
        r2Bound,
        kvBound,
        activeStorageEngine,
        groqConfigured: !!env.GROQ_API_KEY,
        sessionSecretSet: !!env.SESSION_SECRET,
        adminPasswordSet: !!env.ADMIN_PASSWORD
      }, corsHeaders);
    }

    // ── 2. POST /api/admin/test-sync ──────────────────────────────────────────
    if (path === 'admin/test-sync' && request.method === 'POST') {
      const r2Bound = !!env.BUCKET;
      const kvBound = !!env.STATE_KV;

      if (!r2Bound && !kvBound) {
        return jsonResponse({
          success: false,
          error: 'NO_STORAGE_BOUND',
          message: 'Cloudflare Pages has no storage bound yet. Both R2 (BUCKET) and KV (STATE_KV) are missing in Cloudflare settings.',
          instructions: [
            'Go to Cloudflare Dashboard → Workers & Pages → Your Project (mandirwale).',
            'Click Settings → Functions.',
            'Under Bindings, click "+ Add" button.',
            'Select KV Namespace -> Variable name: STATE_KV (or R2 Bucket -> Variable name: BUCKET).',
            'Click Save and Retry deployment.'
          ]
        }, corsHeaders, 400);
      }

      try {
        const testPayload = JSON.stringify({ test: true, timestamp: Date.now() });
        if (r2Bound) {
          await env.BUCKET.put('test_connection.json', testPayload);
          const readObj = await env.BUCKET.get('test_connection.json');
          if (!readObj) throw new Error('R2 write succeeded but read returned null');
        } else if (kvBound) {
          await env.STATE_KV.put('test_connection.json', testPayload);
          const readVal = await env.STATE_KV.get('test_connection.json');
          if (!readVal) throw new Error('KV write succeeded but read returned null');
        }

        return jsonResponse({
          success: true,
          storageEngine: r2Bound ? 'Cloudflare R2 (BUCKET)' : 'Cloudflare KV (STATE_KV)',
          message: '✅ SUCCESS! Cloudflare backend is 100% connected and saving data across all devices!'
        }, corsHeaders);
      } catch (err) {
        return jsonResponse({
          success: false,
          error: 'STORAGE_TEST_FAILED',
          message: `Storage write test failed: ${err.message}`
        }, corsHeaders, 500);
      }
    }

    // ── 3. GET /api/state ─────────────────────────────────────────────────────
    if (path === 'state' && request.method === 'GET') {
      let stateData = null;

      if (env.BUCKET) {
        const object = await env.BUCKET.get('app_state.json');
        if (object) stateData = await object.text();
      } else if (env.STATE_KV) {
        stateData = await env.STATE_KV.get('app_state.json');
      }

      if (!stateData) {
        return jsonResponse({ products: [], settings: {}, gallery: [] }, corsHeaders);
      }

      return new Response(stateData, {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // ── 4. POST /api/state ────────────────────────────────────────────────────
    if (path === 'state' && request.method === 'POST') {
      const bodyText = await request.text();
      if (!bodyText || bodyText.length < 2) {
        return jsonResponse({ error: 'Payload empty' }, corsHeaders, 400);
      }

      if (env.BUCKET) {
        await env.BUCKET.put('app_state.json', bodyText, {
          httpMetadata: { contentType: 'application/json' }
        });
      } else if (env.STATE_KV) {
        await env.STATE_KV.put('app_state.json', bodyText);
      } else {
        return jsonResponse({
          error: 'No storage engine bound in Cloudflare. Please add KV binding (STATE_KV) or R2 binding (BUCKET) in Cloudflare Pages settings.'
        }, corsHeaders, 500);
      }

      return jsonResponse({ success: true, message: 'Saved to Cloudflare storage' }, corsHeaders);
    }

    // ── 5. POST /api/upload ───────────────────────────────────────────────────
    if (path === 'upload' && request.method === 'POST') {
      const contentType = request.headers.get('Content-Type') || '';
      let fileBytes = null;
      let filename = `img_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.webp`;

      if (contentType.includes('json')) {
        const body = await request.json();
        const base64Data = body.image ? body.image.replace(/^data:image\/\w+;base64,/, '') : '';
        fileBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
      } else {
        fileBytes = await request.arrayBuffer();
      }

      let fileUrl = '';
      if (env.BUCKET) {
        await env.BUCKET.put(`uploads/${filename}`, fileBytes, {
          httpMetadata: { contentType: 'image/webp' }
        });
        fileUrl = `/uploads/${filename}`;
      } else if (env.STATE_KV) {
        const base64Str = btoa(String.fromCharCode(...new Uint8Array(fileBytes)));
        await env.STATE_KV.put(`uploads_${filename}`, base64Str);
        fileUrl = `/uploads/${filename}`;
      } else {
        return jsonResponse({ error: 'No storage engine bound for file upload' }, corsHeaders, 500);
      }

      return jsonResponse({ success: true, url: fileUrl }, corsHeaders);
    }

    // ── 6. POST /api/admin/login ──────────────────────────────────────────────
    if (path === 'admin/login' && request.method === 'POST') {
      const body = await request.json();
      const adminPassword = env.ADMIN_PASSWORD || 'marble123';
      const sessionSecret = env.SESSION_SECRET || 'mandirwale_secret_key_2026';

      if (body.password !== adminPassword) {
        return jsonResponse({ error: 'Invalid admin password' }, corsHeaders, 401);
      }

      const token = btoa(`${Date.now()}:${sessionSecret}`);
      return jsonResponse({ success: true, token }, corsHeaders);
    }

    // ── 7. POST /api/ai/chat ──────────────────────────────────────────────────
    if (path === 'ai/chat' && request.method === 'POST') {
      if (!env.GROQ_API_KEY) {
        return jsonResponse({ reply: 'Namaste! Our AI assistant is currently offline. Please click the WhatsApp button to chat with our marble artisans directly!' }, corsHeaders);
      }

      const body = await request.json();
      const userMessage = body.message || 'Hello';

      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: 'You are an expert customer service assistant for Jainson Marble (Mangolpur Kalan, Delhi). Help customers choose marble mandirs, murtis, Makrana white marble, Vietnam white, Corian backlit mandirs, and custom orders. Be polite, warm, and helpful.'
            },
            { role: 'user', content: userMessage }
          ]
        })
      });

      const groqData = await groqRes.json();
      const reply = groqData.choices?.[0]?.message?.content || 'Namaste! How can I assist you with your mandir requirement today?';
      return jsonResponse({ reply }, corsHeaders);
    }

    return jsonResponse({ error: `Endpoint /api/${path} not found` }, corsHeaders, 404);

  } catch (err) {
    return jsonResponse({ error: `Server error: ${err.message}` }, corsHeaders, 500);
  }
}

function jsonResponse(data, headers, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' }
  });
}
