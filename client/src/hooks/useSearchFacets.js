import { useEffect, useState } from 'react';
import axios from 'axios';
import { fetchSearchFacets } from '../api/documentsApi';

const EMPTY_FACETS = { genres: [], years: { min: null, max: null } };

// Genres and year range for the filter sidebar. Failures fall back to empty
// facets: the filters still work, just without suggestions.
export function useSearchFacets(reloadKey) {
  const [facets, setFacets] = useState(EMPTY_FACETS);

  useEffect(() => {
    const controller = new AbortController();
    fetchSearchFacets({ signal: controller.signal })
      .then(setFacets)
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) setFacets(EMPTY_FACETS);
      });
    return () => controller.abort();
  }, [reloadKey]);

  return facets;
}
