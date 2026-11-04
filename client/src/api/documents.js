import { http } from './http';

export async function searchDocuments(params, { signal } = {}) {
  const { data } = await http.get('/documents/search', { params, signal });
  return data.documents;
}

export async function fetchSearchFacets({ signal } = {}) {
  const { data } = await http.get('/documents/facets', { signal });
  return data.facets;
}

export async function uploadDocument({ fileName, content, metadata }) {
  const { data } = await http.post('/documents', { fileName, content, metadata });
  return data.document;
}

export async function deleteDocument(id) {
  await http.delete(`/documents/${id}`);
}
