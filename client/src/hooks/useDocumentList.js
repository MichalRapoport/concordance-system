import { useEffect, useState } from 'react';
import { isCancel, getErrorMessage } from '../services/api';
import { searchDocuments } from '../api/documents';

// Every loaded text, for pickers. Reloads when `reloadKey` changes (a text was
// added or deleted). A failed load is reported, so an empty list is never
// mistaken for "no texts yet".
export function useDocumentList(reloadKey) {
  const [documents, setDocuments] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    searchDocuments({}, { signal: controller.signal })
      .then(setDocuments)
      .catch((requestError) => {
        if (!isCancel(requestError)) {
          setError(getErrorMessage(requestError, 'Failed to load the texts.'));
        }
      });
    return () => controller.abort();
  }, [reloadKey]);

  return { documents, error };
}
