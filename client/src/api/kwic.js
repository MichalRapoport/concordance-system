import { http } from './http';

export async function fetchKwic({ docId, tokenOrder, context }, { signal } = {}) {
  const params = { doc_id: docId, token_order: tokenOrder, context };
  const { data } = await http.get('/kwic', { params, signal });
  return data;
}
