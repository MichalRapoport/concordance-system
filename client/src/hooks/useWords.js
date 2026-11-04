import { fetchWords } from '../api/words';
import { useRequest } from './useRequest';

// A page of the word list. reloadKey forces a refetch after uploads/deletes.
export function useWords({ docId, prefix, limit, offset, reloadKey, enabled = true }) {
  return useRequest(
    (signal) => fetchWords({ docId, prefix, limit, offset }, { signal }),
    [docId, prefix, limit, offset, reloadKey],
    { enabled, fallbackError: 'Failed to load the word list.' }
  );
}
