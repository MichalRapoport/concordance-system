import { useEffect, useState } from 'react';
import { isCancel } from '../services/api';
import { searchDocuments } from '../api/documents';
import { EMPTY_FILTERS, getActiveFilterGroups, toSearchParams } from '../search/searchFilters';

const IDLE = { isLoading: false, suggestions: [], isWordUnknown: false };

// For a search that found nothing: re-run it once per active filter with that
// filter removed, and report which removals would find songs (most first).
// Also checks whether the searched word appears in the corpus at all, since
// no combination of other filters can fix a word nobody sang.
export function useFilterSuggestions(filters) {
  const [state, setState] = useState(IDLE);

  useEffect(() => {
    const controller = new AbortController();
    const countMatches = async (candidateFilters) =>
      (await searchDocuments(toSearchParams(candidateFilters), { signal: controller.signal }))
        .length;

    const groups = getActiveFilterGroups(filters);
    const hasWord = groups.some((group) => group.id === 'word');

    async function findSuggestions() {
      return Promise.all(
        groups.map(async (group) => {
          const relaxedFilters = group.remove(filters);
          return {
            id: group.id,
            label: group.label,
            filters: relaxedFilters,
            count: await countMatches(relaxedFilters),
          };
        })
      );
    }

    // With the word as the only filter, the empty search already answered this.
    async function isWordUnknown() {
      if (!hasWord) return false;
      if (groups.length === 1) return true;
      return (await countMatches({ ...EMPTY_FILTERS, word: filters.word })) === 0;
    }

    setState({ ...IDLE, isLoading: true });
    Promise.all([findSuggestions(), isWordUnknown()])
      .then(([candidates, wordUnknown]) =>
        setState({
          isLoading: false,
          suggestions: candidates
            .filter((candidate) => candidate.count > 0)
            .sort((a, b) => b.count - a.count),
          isWordUnknown: wordUnknown,
        })
      )
      .catch((requestError) => {
        if (!isCancel(requestError)) setState(IDLE);
      });

    return () => controller.abort();
  }, [filters]);

  return state;
}
