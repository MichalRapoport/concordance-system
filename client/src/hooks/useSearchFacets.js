import { useEffect, useState } from 'react';
import { isCancel } from '../services/api';
import { fetchSearchFacets } from '../api/documents';
import { TEXT_FILTER_FIELDS } from '../search/searchFilters';

const EMPTY_FACETS = {
  ...Object.fromEntries(TEXT_FILTER_FIELDS.map(({ key }) => [key, []])),
  genres: [],
  years: { min: null, max: null },
  // Unknown until loaded (or when loading fails), so it is never shown as 0 texts.
  documentCount: null,
};

// Dropdown options and year range for the filter bar. Failures fall back to
// empty facets: the word and year filters still work, the dropdowns are empty.
export function useSearchFacets(reloadKey) {
  const [facets, setFacets] = useState(EMPTY_FACETS);

  useEffect(() => {
    const controller = new AbortController();
    fetchSearchFacets({ signal: controller.signal })
      .then((loaded) => setFacets({ ...EMPTY_FACETS, ...loaded }))
      .catch((requestError) => {
        if (!isCancel(requestError)) setFacets(EMPTY_FACETS);
      });
    return () => controller.abort();
  }, [reloadKey]);

  return facets;
}
