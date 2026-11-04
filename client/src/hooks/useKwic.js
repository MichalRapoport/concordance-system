import { useEffect, useState } from 'react';
import { isCancel } from '../api/http';
import { getErrorMessage } from '../api/errors';
import { fetchKwic } from '../api/kwic';

// Loads the surrounding lines for one occurrence. A newer request aborts the
// one in flight, so stepping quickly through occurrences never shows a stale
// response. `kwic` is only returned while it belongs to `occurrence`; a
// context-size change for the same occurrence keeps the old lines meanwhile.
export function useKwic(occurrence, context) {
  const [kwic, setKwic] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!occurrence) return undefined;
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchKwic(
      { docId: occurrence.doc_id, tokenOrder: occurrence.token_order, context },
      { signal: controller.signal }
    )
      .then(setKwic)
      .catch((requestError) => {
        if (isCancel(requestError)) return;
        setKwic(null);
        setError(getErrorMessage(requestError, 'Failed to load context.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [occurrence, context]);

  const isCurrent =
    kwic &&
    occurrence &&
    kwic.doc_id === occurrence.doc_id &&
    kwic.token_order === occurrence.token_order;

  return { kwic: isCurrent ? kwic : null, isLoading, error };
}
