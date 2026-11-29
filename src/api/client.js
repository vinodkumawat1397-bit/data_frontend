import axios from 'axios';

const SESSION_KEY = 'scipulse_session_id';

/**
 * In development: Vite proxies /api → http://127.0.0.1:8000 (see vite.config.js)
 *   or uses VITE_API_BASE_URL from .env.local.
 * In production (Netlify): VITE_API_BASE_URL can be set to your Render backend URL
 *   (with or without trailing /api), or omitted to use Netlify's /api/* proxy in netlify.toml.
 */
function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '');
  if (raw === '/api' || raw.endsWith('/api')) {
    return raw;
  }
  return `${raw}/api`;
}

const BASE_URL = resolveApiBaseUrl();

export function getSessionId() {
  let sid = localStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = 'sess_' + Math.random().toString(36).slice(2, 11);
    localStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000,
});

export function extractErrorMessage(err) {
  if (err?.response?.data?.detail) {
    const d = err.response.data.detail;
    return typeof d === 'string' ? d : JSON.stringify(d);
  }
  if (err?.message) return err.message;
  return 'An unexpected request error occurred.';
}
