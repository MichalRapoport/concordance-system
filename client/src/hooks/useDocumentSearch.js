import { useEffect, useState } from 'react';
import axios from 'axios';
import { useDebouncedValue } from '@mantine/hooks';
import { getErrorMessage, searchDocuments } from '../api/documentsApi';
import { toSearchParams } from '../search/searchFilters';

const SEARCH_DEBOUNCE_MS = 300;

// Runs a search whenever the filters settle (or reloadKey changes after an
// upload). A newer search aborts the one in flight, so stale responses never
// overwrite fresh results.
export function useDocumentSearch(filters, reloadKey) {
  const [debouncedFilters] = useDebouncedValue(filters, SEARCH_DEBOUNCE_MS);
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    searchDocuments(toSearchParams(debouncedFilters), { signal: controller.signal })
      .then(setDocuments)
      .catch((requestError) => {
        if (axios.isCancel(requestError)) return;
        setDocuments([]);
        setError(getErrorMessage(requestError, 'Search failed.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [debouncedFilters, reloadKey]);

  return { documents, isLoading, error };
}
