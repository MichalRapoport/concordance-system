import axios from 'axios';

export async function fetchWords({ signal } = {}) {
  const { data } = await axios.get('/api/words', { signal });
  return data.words ?? [];
}
