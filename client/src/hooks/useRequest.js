import { useCallback, useEffect, useState } from 'react';
import { isCancel, getErrorMessage } from '../services/api';

// Runs `fetcher(request)` once per `request` object; a null request clears the
// result. A new request aborts the one in flight, so a stale response is never
// shown. The previous result stays on screen while the next one loads, and
// also after an error, so the view never flashes empty. `error.field` names
// the request parameter the server rejected, when it says. `retry` sends the
// same request again.
export function useRequest(fetcher, request, fallbackMessage) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!request) {
      // A cleared request may have aborted one in flight, whose `finally`
      // skips the reset, so clear the loading flag here too.
      setResult(null);
      setError(null);
      setIsLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetcher(request, { signal: controller.signal })
      .then(setResult)
      .catch((requestError) => {
        if (isCancel(requestError)) return;
        setError({
          message: getErrorMessage(requestError, fallbackMessage),
          field: requestError.response?.data?.field ?? null,
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [fetcher, request, fallbackMessage, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { result, error, isLoading, retry };
}
