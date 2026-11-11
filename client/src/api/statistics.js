import { http } from './http';

export async function fetchStatistics({ docId, freqLimit } = {}) {
  const params = {};
  if (docId !== undefined) params.doc_id = docId;
  if (freqLimit !== undefined) params.freq_limit = freqLimit;
  const { data } = await http.get('/statistics', { params });
  return data;
}
