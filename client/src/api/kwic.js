import { api } from '../services/api';

export async function fetchKwic({ docId, tokenOrder, context }, { signal } = {}) {
  const params = { doc_id: docId, token_order: tokenOrder, context };
  const response = await api.get('/kwic', { params, signal });
  return response.data;
}
