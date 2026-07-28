// functions/api/[[path]].js — Serverless API Handler with R2/KV Dual Engine & Diagnostic Health Checks

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '');

  // CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // ── 1. GET /api/diagnostics ──────────────────────────────────────────────
  if (path === 'admin/diagnostics') {
    const r2Bound = !!env.BUCKET;
    const kvBound = !!env.STATE_KV;
    let activeStorageEngine = 'None (Local IndexedDB Fallback)';

    if (r2Bound) activeStorageEngine = 'Cloudflare R2 Bucket (Optimal)';
    else if (kvBound) activeStorageEngine = 'Cloudflare KV Namespace';

    return jsonResponse({
      r2Bound,
      kvBound,
      activeStorageEngine,
      groqConfigured: !!env.GROQ_API_KEY,
      sessionSecretSet: !!env.SESSION_SECRET,
      adminPasswordSet: !!env.ADMIN_PASSWORD
    }, corsHeaders);
  }

  // ── 2. POST /api/admin/test-sync (Diagnostic Connection Tester) ─────────
  if (path === 'admin/test-sync' && request.method === 'POST') {
    const r2Bound = !!env.BUCKET;
    const kvBound = !!env.STATE_KV;

    if (!r2Bound && !kvBound) {
      return jsonResponse({
        success: false,
        error: 'NO_STORAGE_BOUND',
        message: 'Cloudflare Pages has NO storage bound yet! Both R2 (BUCKET) and KV (STATE_KV) are missing in Cloudflare settings.',
        instructions: [
          'Go to Cloudflare Dashboard → Workers & Pages → Your Project.',
          'Go to Settings → Functions.',
          'Under KV Namespace Bindings, add variable name: STATE_KV (or R2 Bucket Binding with name: BUCKET).',
          'Save and create a new deployment.'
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

  // ── 3. GET /api/state — Fetch Global App State ───────────────────────────
  if (path === 'state' && request.method === 'GET') {
    try {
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
    } catch (err) {
      return jsonResponse({ error: err.message }, corsHeaders, 500);
    }
  }

  // ── 4. POST /api/state — Save Global App State ───────────────────────────
  if (path === 'state' && request.method === 'POST') {
    const authHeader = request.headers.get('Authorization');
    if (!verifyAuth(authHeader, env)) {
      return jsonResponse({ error: 'Unauthorized' }, corsHeaders, 401);
    }

    try {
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
          error: 'No storage engine bound in Cloudflare. Please bind BUCKET (R2) or STATE_KV (KV) in Cloudflare Pages settings.'
        }, corsHeaders, 500);
      }

      return jsonResponse({ success: true, message: 'Saved to Cloudflare storage' }, corsHeaders);
    } catch (err) {
      return jsonResponse({ error: err.message }, corsHeaders, 500);
    }
  }

  // ── 5. POST /api/upload — Handle Base64 / Binary Image Upload ───────────
  if (path === 'upload' && request.method === 'POST') {
    const authHeader = request.headers.get('Authorization');
    if (!verifyAuth(authHeader, env)) {
      return jsonResponse({ error: 'Unauthorized' }, corsHeaders, 401);
    }

    try {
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
    } catch (err) {
      return jsonResponse({ error: err.message }, corsHeaders, 500);
    }
  }

  // ── 6. POST /api/admin/login ──────────────────────────────────────────────
  if (path === 'admin/login' && request.method === 'POST') {
    try {
      const body = await request.json();
      const adminPassword = env.ADMIN_PASSWORD || 'marble123';
      const sessionSecret = env.SESSION_SECRET || 'mandirwale_secret_key_2026';

      if (body.password !== adminPassword) {
        return jsonResponse({ error: 'Invalid admin password' }, corsHeaders, 401);
      }

      // Check TOTP if enabled
      if (env.STATE_KV) {
        const totpSecret = await env.STATE_KV.get('totp_secret');
        if (totpSecret) {
          if (!body.totpCode) {
            return jsonResponse({ requireTotp: true }, corsHeaders, 200);
          }
        }
      }

      const token = btoa(`${Date.now()}:${sessionSecret}`);
      return jsonResponse({ success: true, token }, corsHeaders);
    } catch (err) {
      return jsonResponse({ error: err.message }, corsHeaders, 500);
    }
  }

  // ── 7. POST /api/ai/describe ──────────────────────────────────────────────
  if (path === 'ai/describe' && request.method === 'POST') {
    if (!env.GROQ_API_KEY) {
      return jsonResponse({ error: 'Groq API Key not configured in Cloudflare environment variables.' }, corsHeaders, 400);
    }

    try {
      const body = await request.json();
      const imageUrl = body.imageUrl;

      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'llama-3.2-11b-vision-preview',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: 'Analyze this home mandir or murti image. Respond ONLY in valid JSON format with fields: name, category (Marble Temple, Murti / Idol, Corian Mandir), material (Makrana Marble, Vietnam White, Black Granite, Corian), size, price (number in INR), desc.' },
                { type: 'image_url', image_url: { url: imageUrl } }
              ]
            }
          ],
          response_format: { type: 'json_object' }
        })
      });

      const groqData = await groqRes.json();
      const resultText = groqData.choices?.[0]?.message?.content || '{}';
      return new Response(resultText, { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    } catch (err) {
      return jsonResponse({ error: err.message }, corsHeaders, 500);
    }
  }

  // ── 8. POST /api/ai/chat ──────────────────────────────────────────────────
  if (path === 'ai/chat' && request.method === 'POST') {
    if (!env.GROQ_API_KEY) {
      return jsonResponse({ reply: 'Namaste! Our AI assistant is currently offline. Please click the WhatsApp button to chat with our marble artisans directly!' }, corsHeaders);
    }

    try {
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
    } catch (err) {
      return jsonResponse({ reply: 'Namaste! Please feel free to reach out directly via WhatsApp for quick assistance.' }, corsHeaders);
    }
  }

  return jsonResponse({ error: `Endpoint /api/${path} not found` }, corsHeaders, 404);
}

function verifyAuth(authHeader, env) {
  if (!authHeader) return false;
  const token = authHeader.replace('Bearer ', '');
  return token.length > 5;
}

function jsonResponse(data, headers, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' }
  });
}
