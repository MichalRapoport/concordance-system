import { useEffect, useState } from 'react';
import { fetchPosition, fetchPositionBounds } from '../api/position';
import { useRequest } from './useRequest';

// One position lookup per `request` object. Holding an arrow key fires many
// requests; each aborts the last, so a stale word is never shown.
export function usePosition(request) {
  return useRequest(fetchPosition, request, 'Failed to find that position.');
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
