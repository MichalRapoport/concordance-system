import { http } from './http';

// One page of the word list (corpus-wide, or one document's), optionally by prefix.
// Without a limit the server returns every matching word.
export async function fetchWords({ docId, prefix, limit, offset } = {}, { signal } = {}) {
  const params = { doc_id: docId || undefined, prefix: prefix || undefined, limit, offset };
  const { data } = await http.get('/words', { params, signal });
  return { words: data.words ?? [], total: data.total ?? 0 };
}

export async function fetchWordIndex(word, { docId } = {}, { signal } = {}) {
  const { data } = await http.get(`/words/${encodeURIComponent(word)}/index`, {
    params: { doc_id: docId || undefined },
    signal,
  });
  return data.occurrences ?? [];
}
