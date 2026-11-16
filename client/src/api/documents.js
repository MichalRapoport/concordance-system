import { api } from '../services/api';

export async function searchDocuments(params, { signal } = {}) {
  const response = await api.get('/documents/search', { params, signal });
  return response.data.documents;
}

export async function fetchSearchFacets({ signal } = {}) {
  const response = await api.get('/documents/facets', { signal });
  return response.data.facets;
}

export async function deleteDocument(id) {
  await api.delete(`/documents/${id}`);
}
