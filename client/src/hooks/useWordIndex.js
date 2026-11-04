import { fetchWordIndex } from '../api/words';
import { useRequest } from './useRequest';

// Every occurrence of one word, optionally within one document.
export function useWordIndex(word, docId) {
  return useRequest((signal) => fetchWordIndex(word, { docId }, { signal }), [word, docId], {
    fallbackError: 'Failed to load occurrences.',
  });
}
