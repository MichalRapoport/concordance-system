import axios from 'axios';

export const MODE_FIELDS = {
  page: ['page', 'line'],
  paragraph: ['paragraph', 'sentence'],
};

// Looks up a position either by coordinates in `mode` (a, b and an optional
// word number) or by `tokenOrder`, which is how the finder steps word by word.
export async function fetchPosition({ docId, mode, a, b, word, tokenOrder }, { signal } = {}) {
  const [aName, bName] = MODE_FIELDS[mode];
  const params =
    tokenOrder != null
      ? { doc_id: docId, mode, token_order: tokenOrder }
      : { doc_id: docId, mode, [aName]: a, [bName]: b, word: word || undefined };
  const response = await axios.get('/api/position', { params, signal });
  return response.data;
}

export async function fetchPositionBounds(docId, { signal } = {}) {
  const response = await axios.get('/api/position/bounds', { params: { doc_id: docId }, signal });
  return response.data;
}
