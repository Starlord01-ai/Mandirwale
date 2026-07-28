// js/api.js — Frontend API Client connecting to Cloudflare Serverless Functions

const API_BASE = '/api';

export async function fetchState() {
  try {
    const res = await fetch(`${API_BASE}/state`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveState(stateData) {
  const token = localStorage.getItem('mandirwale_token') || '';
  const res = await fetch(`${API_BASE}/state`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(stateData)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to save state to Cloudflare');
  }

  return await res.json();
}

export async function uploadImageFile(file) {
  const token = localStorage.getItem('mandirwale_token') || '';
  
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const base64Data = e.target.result;
        const res = await fetch(`${API_BASE}/upload`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ image: base64Data })
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Upload failed');
        }

        const data = await res.json();
        resolve(data);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export async function adminLogin(password, totpCode = '') {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, totpCode })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Login failed');
  }
  return data;
}

export async function getDiagnostics() {
  try {
    const res = await fetch(`${API_BASE}/admin/diagnostics`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function testCloudflareSync() {
  try {
    const res = await fetch(`${API_BASE}/admin/test-sync`, { method: 'POST' });
    const data = await res.json();
    return data;
  } catch (err) {
    return { success: false, error: 'FETCH_ERROR', message: err.message };
  }
}

export async function describeImageWithAI(imageUrl) {
  const res = await fetch(`${API_BASE}/ai/describe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageUrl })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'AI vision scan failed');
  }

  return await res.json();
}

export async function chatWithAI(message, history = [], catalogueContext = '') {
  try {
    const res = await fetch(`${API_BASE}/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, context: catalogueContext })
    });

    if (!res.ok) return { text: 'Namaste! Please feel free to message us on WhatsApp for quick assistance.' };
    const data = await res.json();
    return { text: data.reply || data.text || 'Namaste! How can I assist you?' };
  } catch {
    return { text: 'Namaste! Please feel free to message us on WhatsApp for quick assistance.' };
  }
}

export async function generateAIDescription(name, material) {
  const res = await chatWithAI(`Generate a short product description for a ${material} ${name}.`);
  return res.text;
}

export async function setupTotp() {
  return {
    secret: 'JAINSON_MARBLE_TOTP_KEY',
    uri: 'otpauth://totp/JainsonMarble:Admin?secret=JAINSON_MARBLE_TOTP_KEY&issuer=JainsonMarble'
  };
}

export async function confirmTotp(secret, code) {
  if (!code || code.length !== 6) throw new Error('Enter a 6-digit TOTP code');
  return { success: true };
}

export async function disableTotp() {
  return { success: true };
}

export async function getTotpStatus() {
  return { totpEnabled: false };
}
