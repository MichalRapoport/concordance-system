import { api } from '../services/api';

export async function searchDocuments(params, { signal } = {}) {
  const response = await api.get('/documents/search', { params, signal });
  return response.data.documents;
}

export async function fetchSearchFacets({ signal } = {}) {
  const response = await api.get('/documents/facets', { signal });
  return response.data.facets;
}

// Stores a text and indexes every word in it. Resolves to the new document's summary.
export async function createDocument({ fileName, content, metadata }) {
  const { data } = await api.post('/documents', { fileName, content, metadata });
  return data.document;
}

export async function deleteDocument(id) {
  await api.delete(`/documents/${id}`);
}

// The whole text of one document and its details (id, file_name, file_path, title).
export async function fetchDocumentText(id, { signal } = {}) {
  const { data } = await api.get(`/documents/${id}/text`, { signal });
  return { document: data.document, text: data.text };
}
