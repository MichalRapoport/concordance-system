// Prefer the server's error message (e.g. a 400 validation error) over axios' generic one.
export function getErrorMessage(error, fallback) {
  return error.response?.data?.error || error.message || fallback;
}
