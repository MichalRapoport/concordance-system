// Free-text metadata filters; keys match the /api/documents/search query params.
export const TEXT_FILTER_FIELDS = [
  { key: 'title', label: 'Title' },
  { key: 'author', label: 'Artist / Author' },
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

// Drop unset filters so the request only carries what the user entered.
export function toSearchParams(filters) {
  return Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => !isEmptyValue(value))
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
  );
}
