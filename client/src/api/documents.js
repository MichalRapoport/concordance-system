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
