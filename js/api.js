// js/api.js — API Client for Cloudflare Functions

import { state } from './state.js';

function getHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (state.authToken) {
    h['Authorization'] = `Bearer ${state.authToken}`;
  }
  return h;
}

export async function fetchState() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export async function saveState(data) {
  try {
    const res = await fetch('/api/state', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to save state');
    }
    return await res.json();
  } catch (e) {
    throw e;
  }
}

export async function uploadImageFile(file) {
  const formData = new FormData();
  formData.append('file', file);

  const headers = {};
  if (state.authToken) {
    headers['Authorization'] = `Bearer ${state.authToken}`;
  }

  const res = await fetch('/api/upload', {
    method: 'POST',
    headers,
    body: formData
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Upload failed');
  }

  return await res.json();
}

export async function adminLogin(password, totp = '') {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, totp })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Login failed');
  }
  return data;
}

export async function setupTotp() {
  const res = await fetch('/api/admin/setup-totp', {
    method: 'POST',
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Failed to setup TOTP');
  return await res.json();
}

export async function confirmTotp(secret, code) {
  const res = await fetch('/api/admin/confirm-totp', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ secret, code })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Invalid code');
  return data;
}

export async function disableTotp() {
  const res = await fetch('/api/admin/disable-totp', {
    method: 'POST',
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Failed to disable TOTP');
  return await res.json();
}

export async function getTotpStatus() {
  const res = await fetch('/api/admin/totp-status', { headers: getHeaders() });
  if (!res.ok) return { totpEnabled: false };
  return await res.json();
}

export async function getDiagnostics() {
  const res = await fetch('/api/admin/diagnostics');
  if (!res.ok) return null;
  return await res.json();
}

export async function describeImageWithAI(imageUrl) {
  const res = await fetch('/api/ai/describe', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ imageUrl })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'AI Vision failed');
  }
  return await res.json();
}

export async function chatWithAI(message, history, catalogue) {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, catalogue })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'AI Chat unavailable');
  }
  return await res.json();
}

export async function generateAIDescription(name, category, material, size) {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ task: 'describe', name, category, material, size })
  });
  if (!res.ok) throw new Error('AI description failed');
  return await res.json();
}
