import { api } from '../services/api';

export async function fetchStatistics({ docId, freqLimit } = {}) {
  const params = {};
  if (docId !== undefined) params.docId = docId;
  if (freqLimit !== undefined) params.freqLimit = freqLimit;
  const { data } = await api.get('/statistics', { params });
  return data;
}
