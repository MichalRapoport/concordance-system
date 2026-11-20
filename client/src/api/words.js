import { api } from '../services/api';

// The vocabulary: every distinct word with its length and frequency, across all
// texts or in `docId` only.
export async function fetchWords({ docId } = {}, { signal } = {}) {
  const params = docId ? { doc_id: docId } : {};
  const { data } = await api.get('/words', { params, signal });
  return data.words ?? [];
}

// Every place `word` occurs, across all texts or in `docId` only.
export async function fetchWordIndex(word, { docId } = {}, { signal } = {}) {
  const params = docId ? { doc_id: docId } : {};
  const { data } = await api.get(`/words/${encodeURIComponent(word)}/index`, { params, signal });
  return data.occurrences ?? [];
}
