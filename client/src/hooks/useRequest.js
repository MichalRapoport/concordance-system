import { useCallback, useEffect, useState } from 'react';
import { isCancel } from '../api/http';
import { getErrorMessage } from '../api/errors';

// Runs request(signal) whenever deps change and tracks { data, loading, error }.
// A newer request aborts the one in flight, so a stale response never wins.
// While a new request loads, the previous data stays (pages don't flash empty).
// With enabled=false nothing is requested and the state is reset.
export function useRequest(request, deps, { enabled = true, fallbackError = 'Request failed.' } = {}) {
  const [state, setState] = useState({ data: undefined, loading: enabled, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setState({ data: undefined, loading: false, error: null });
      return undefined;
    }
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: null }));
    request(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, loading: false, error: null });
      })
      .catch((requestError) => {
        if (isCancel(requestError) || controller.signal.aborted) return;
        setState({ data: undefined, loading: false, error: getErrorMessage(requestError, fallbackError) });
      });
    return () => controller.abort();
    // `request` is a new closure each render; deps lists what it actually reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { ...state, retry };
}
