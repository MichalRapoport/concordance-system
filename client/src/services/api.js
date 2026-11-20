import axios from 'axios';

// The one HTTP client every request goes through. Paths are relative to /api,
// which Vite proxies to the server in development.
export const api = axios.create({ baseURL: '/api' });

// True when a request was aborted on purpose (a newer one replaced it).
export const isCancel = axios.isCancel;

// Prefer the server's error message (e.g. a 400 validation error) over axios' generic one.
export function getErrorMessage(error, fallback) {
  return error.response?.data?.error || error.message || fallback;
}
