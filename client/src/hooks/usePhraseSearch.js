import { useEffect, useState } from 'react';
import axios from 'axios';
import { getErrorMessage } from '../api/documents';
import { searchPhrase } from '../api/phrases';

// Runs one phrase search per `request` object. A new request (another page,
// another text) aborts the one in flight, so a stale page is never shown. The
// previous result stays on screen while the next one loads.
export function usePhraseSearch(request) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!request) {
      setResult(null);
      setError(null);
      setIsLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    searchPhrase(request, { signal: controller.signal })
      .then(setResult)
      .catch((requestError) => {
        if (axios.isCancel(requestError)) return;
        setResult(null);
        setError(getErrorMessage(requestError, 'Failed to search for the phrase.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [request]);

  return { result, error, isLoading };
}
