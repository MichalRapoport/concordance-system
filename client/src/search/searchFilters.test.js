import { describe, expect, test } from 'vitest';
import {
  EMPTY_FILTERS,
  countActiveFilters,
  getActiveFilterGroups,
  hasActiveFilters,
  toSearchParams,
} from './searchFilters';

const withFilters = (overrides) => ({ ...EMPTY_FILTERS, ...overrides });

describe('hasActiveFilters', () => {
  test('is false for the empty filters and blank strings', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters(withFilters({ title: '   ' }))).toBe(false);
  });

  test('is true once any filter has a value', () => {
    expect(hasActiveFilters(withFilters({ genre: ['rock'] }))).toBe(true);
    expect(hasActiveFilters(withFilters({ yearFrom: 1990 }))).toBe(true);
  });
});

test('countActiveFilters counts only the given keys', () => {
  const filters = withFilters({ composer: 'x', album: 'y', title: 'z' });
  expect(countActiveFilters(filters, ['composer', 'album', 'performer'])).toBe(2);
});

describe('toSearchParams', () => {
  test('drops unset filters and trims strings', () => {
    expect(toSearchParams(withFilters({ word: ' love ', genre: ['pop'], yearTo: '' }))).toEqual({
      word: 'love',
      genre: ['pop'],
    });
  });
});

describe('getActiveFilterGroups', () => {
  test('labels each active filter and treats the year range as one', () => {
    const groups = getActiveFilterGroups(withFilters({ word: 'sun', author: 'Ann', yearFrom: '1990', yearTo: '2000' }));
    expect(groups.map((group) => group.id)).toEqual(['word', 'author', 'years']);
    expect(groups.find((group) => group.id === 'years').label).toBe('years: 1990–2000');
  });

  test('describes open-ended year ranges', () => {
    expect(getActiveFilterGroups(withFilters({ yearFrom: '1990' }))[0].label).toBe('years: from 1990');
    expect(getActiveFilterGroups(withFilters({ yearTo: '2000' }))[0].label).toBe('years: until 2000');
  });

  test('remove() clears only that group, including both year bounds', () => {
    const filters = withFilters({ word: 'sun', yearFrom: '1990', yearTo: '2000' });
    const years = getActiveFilterGroups(filters).find((group) => group.id === 'years');
    expect(years.remove(filters)).toEqual(withFilters({ word: 'sun' }));
  });
});
