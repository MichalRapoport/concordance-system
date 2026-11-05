import axios from 'axios';

// Every place the words of `q` stand next to each other in that order, in all
// texts or in `docId` only, one page (`limit`, `offset`) at a time.
export async function searchPhrase({ q, docId, limit, offset }, { signal } = {}) {
  const params = { q, doc_id: docId || undefined, limit, offset };
  const response = await axios.get('/api/phrases/search', { params, signal });
  return response.data;
}
