import axios from 'axios';

export async function fetchStatistics({ docId, freqLimit } = {}) {
  const params = {};
  if (docId !== undefined) params.doc_id = docId;
  if (freqLimit !== undefined) params.freq_limit = freqLimit;
  const { data } = await axios.get('/api/statistics', { params });
  return data;
}
