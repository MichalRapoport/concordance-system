import { useCallback, useEffect, useState } from 'react';
import { isCancel, getErrorMessage } from '../services/api';
import { searchDocuments } from '../api/documents';

// Every loaded text, for pickers. Reloads when `reloadKey` changes (a text was
// added or deleted). A failed load is reported, so an empty list is never
// mistaken for "no texts yet". `retry` loads the list again.
export function useDocumentList(reloadKey) {
  const [documents, setDocuments] = useState([]);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    searchDocuments({}, { signal: controller.signal })
      .then(setDocuments)
      .catch((requestError) => {
        if (!isCancel(requestError)) {
          setError(getErrorMessage(requestError, "The list of texts couldn't be loaded."));
        }
      });
    return () => controller.abort();
  }, [reloadKey, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { documents, error, retry };
}
