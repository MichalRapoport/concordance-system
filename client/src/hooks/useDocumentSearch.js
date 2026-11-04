import { useEffect, useState } from 'react';
import { isCancel } from '../api/http';
import { useDebouncedValue } from '@mantine/hooks';
import { searchDocuments } from '../api/documents';
import { getErrorMessage } from '../api/errors';
import { toSearchParams } from '../search/searchFilters';

const SEARCH_DEBOUNCE_MS = 300;

// Runs a search whenever the filters settle (or reloadKey changes after an
// upload). A newer search aborts the one in flight, so stale responses never
// overwrite fresh results. searchedFilters are the filters the current
// documents were found with, which can lag behind what the user is typing.
export function useDocumentSearch(filters, reloadKey) {
  const [debouncedFilters] = useDebouncedValue(filters, SEARCH_DEBOUNCE_MS);
  const [result, setResult] = useState({ documents: [], searchedFilters: filters });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    searchDocuments(toSearchParams(debouncedFilters), { signal: controller.signal })
      .then((documents) => setResult({ documents, searchedFilters: debouncedFilters }))
      .catch((requestError) => {
        if (isCancel(requestError)) return;
        setResult({ documents: [], searchedFilters: debouncedFilters });
        setError(getErrorMessage(requestError, 'Search failed.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [debouncedFilters, reloadKey]);

  return { ...result, isLoading, error };
}
