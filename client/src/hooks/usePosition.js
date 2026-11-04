import { useEffect, useState } from 'react';
import axios from 'axios';
import { getErrorMessage } from '../api/documents';
import { fetchPosition, fetchPositionBounds } from '../api/position';

// Runs one position lookup per `request` object. A new request aborts the one
// in flight, so holding an arrow key never shows a stale word. The previous
// result stays on screen while the next one loads, and also after an error,
// so the view never flashes empty. `error.field` names the out-of-range input.
export function usePosition(request) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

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

    fetchPosition(request, { signal: controller.signal })
      .then(setResult)
      .catch((requestError) => {
        if (axios.isCancel(requestError)) return;
        setError({
          message: getErrorMessage(requestError, 'Failed to find that position.'),
          field: requestError.response?.data?.field ?? null,
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [request]);

  return { result, error, isLoading };
}

// Line counts per page and sentence counts per paragraph, for the input ranges.
export function usePositionBounds(docId) {
  const [bounds, setBounds] = useState(null);

  useEffect(() => {
    setBounds(null);
    if (!docId) return undefined;
    const controller = new AbortController();
    // The bounds only add "/ 40" hints to the inputs; without them the finder
    // still works and the server reports out-of-range values, so a failure
    // here is deliberately silent.
    fetchPositionBounds(docId, { signal: controller.signal })
      .then(setBounds)
      .catch(() => {});
    return () => controller.abort();
  }, [docId]);

  return bounds;
}
