import axios from 'axios';

// The one HTTP client every request goes through. Paths are relative to /api,
// which Vite proxies to the server in development.
export const api = axios.create({ baseURL: '/api' });

// True when a request was aborted on purpose (a newer one replaced it).
export const isCancel = axios.isCancel;

// A message a person can act on. The server's own text is kept for 4xx
// answers (e.g. a validation error names the bad field); network failures and
// 5xx answers are internal, so they get a plain explanation instead.
export function getErrorMessage(error, fallback) {
  const status = error?.response?.status;
  if (error?.response === undefined && error?.request) {
    return "Can't reach the server. Check your connection and try again.";
  }
  if (status === 503) return "The database isn't available right now. Try again in a moment.";
  if (status >= 500) return fallback || 'Something went wrong on our side. Try again in a moment.';
  return error?.response?.data?.error || error?.message || fallback;
}
