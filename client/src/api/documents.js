import axios from 'axios';

export async function searchDocuments(params, { signal } = {}) {
  const response = await axios.get('/api/documents/search', { params, signal });
  return response.data.documents;
}

export async function fetchSearchFacets({ signal } = {}) {
  const response = await axios.get('/api/documents/facets', { signal });
  return response.data.facets;
}

export async function deleteDocument(id) {
  await axios.delete(`/api/documents/${id}`);
}

// Prefer the server's error message (e.g. a 400 validation error) over axios' generic one.
export function getErrorMessage(error, fallback) {
  return error.response?.data?.error || error.message || fallback;
}
