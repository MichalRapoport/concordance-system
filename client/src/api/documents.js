import axios from 'axios';

export async function searchDocuments(params, { signal } = {}) {
  const response = await axios.get('/api/documents/search', { params, signal });
  return response.data.documents;
}

export async function fetchSearchFacets({ signal } = {}) {
  const response = await axios.get('/api/documents/facets', { signal });
  return response.data.facets;
}

export async function uploadDocument(payload, { getToken } = {}) {
  const token = await getToken?.();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await axios.post('/api/documents', payload, { headers });
  return response.data;
}

export async function deleteDocument(id, { getToken } = {}) {
  const token = await getToken?.();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  await axios.delete(`/api/documents/${id}`, { headers });
}

// Prefer the server's error message (e.g. a 400 validation error) over axios' generic one.
export function getErrorMessage(error, fallback) {
  return error.response?.data?.error || error.message || fallback;
}
