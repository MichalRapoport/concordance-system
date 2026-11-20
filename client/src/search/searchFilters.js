// Pick-from-list metadata filters; keys match the /api/documents/search query
// params and the /api/documents/facets option lists. `primary` ones sit in the
// filter bar itself, the rest under "More filters".
export const TEXT_FILTER_FIELDS = [
  { key: 'title', label: 'Title', primary: true },
  { key: 'author', label: 'Artist / Author', primary: true },
  { key: 'composer', label: 'Composer' },
  { key: 'performer', label: 'Performer' },
  { key: 'album', label: 'Album' },
];

export const EMPTY_FILTERS = {
  word: '',
  ...Object.fromEntries(TEXT_FILTER_FIELDS.map(({ key }) => [key, ''])),
  genre: [],
  yearFrom: '',
  yearTo: '',
};

function isEmptyValue(value) {
  if (Array.isArray(value)) return value.length === 0;
  return String(value).trim() === '';
}

export function hasActiveFilters(filters) {
  return Object.values(filters).some((value) => !isEmptyValue(value));
}

// How many of the given filter keys are set, e.g. for a "More filters (2)" badge.
export function countActiveFilters(filters, keys) {
  return keys.filter((key) => !isEmptyValue(filters[key])).length;
}

function clearFilterKeys(filters, keys) {
  return { ...filters, ...Object.fromEntries(keys.map((key) => [key, EMPTY_FILTERS[key]])) };
}

function describeYearRange(yearFrom, yearTo) {
  if (isEmptyValue(yearTo)) return `from ${yearFrom}`;
  if (isEmptyValue(yearFrom)) return `until ${yearTo}`;
  return `${yearFrom}–${yearTo}`;
}

// Each active filter as a user-facing label plus the filter keys that remove
// it. The year range counts as one filter, since its two bounds work together.
export function getActiveFilterGroups(filters) {
  const groups = [];
  const addGroup = (id, label, keys) =>
    groups.push({ id, label, remove: (current) => clearFilterKeys(current, keys) });

  if (!isEmptyValue(filters.word)) {
    addGroup('word', `word: "${filters.word.trim()}"`, ['word']);
  }
  for (const { key, label } of TEXT_FILTER_FIELDS) {
    if (!isEmptyValue(filters[key])) {
      addGroup(key, `${label.toLowerCase()}: "${filters[key].trim()}"`, [key]);
    }
  }
  if (!isEmptyValue(filters.genre)) {
    addGroup('genre', `genre: ${filters.genre.join(', ')}`, ['genre']);
  }
  if (!isEmptyValue(filters.yearFrom) || !isEmptyValue(filters.yearTo)) {
    addGroup('years', `years: ${describeYearRange(filters.yearFrom, filters.yearTo)}`, [
      'yearFrom',
      'yearTo',
    ]);
  }
  return groups;
}

// Drop unset filters so the request only carries what the user entered.
export function toSearchParams(filters) {
  return Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => !isEmptyValue(value))
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
  );
}
