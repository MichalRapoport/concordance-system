import axios from 'axios';

export async function fetchKwic({ docId, tokenOrder, context }, { signal } = {}) {
  const params = { doc_id: docId, token_order: tokenOrder, context };
  const response = await axios.get('/api/kwic', { params, signal });
  return response.data;
}
