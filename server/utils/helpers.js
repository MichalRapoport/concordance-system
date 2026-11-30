'use strict';

// Helper functions the controllers use to read a request.
// Controllers keep only the handlers: read input → call the service → answer.

const { normalizeWord } = require('./textTokenizer');
const { ValidationError } = require('./http');
const { TEXT_FILTER_COLUMNS } = require('../repositories/documentRepository');

// ---------- document search (documentController) ----------

// A trimmed text value, or null when it is missing or blank.
function readText(query, key) {
  const value = query[key];
  if (value === undefined) return null;
  if (typeof value !== 'string') throw new ValidationError(`${key} must be a single value`);
  return value.trim() || null;
}

function readYear(query, key) {
  const value = readText(query, key);
  if (value === null) return null;
  const year = Number(value);
  if (!Number.isInteger(year)) throw new ValidationError(`${key} must be an integer`);
  return year;
}

// ?genre=pop or ?genre=pop&genre=rock → ['pop', 'rock']
function readGenres(query) {
  if (query.genre === undefined) return [];
  const values = Array.isArray(query.genre) ? query.genre : [query.genre];
  if (!values.every((value) => typeof value === 'string')) {
    throw new ValidationError('genre must be a string or a list of strings');
  }
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

// One word, normalized the same way a loaded text is ("Hello," → "hello").
function readWord(query) {
  const value = readText(query, 'word');
  if (value === null) return null;
  if (/\s/.test(value)) throw new ValidationError('word must be a single word');
  const word = normalizeWord(value);
  if (word === '') throw new ValidationError('word must contain a letter or digit');
  return word;
}

// Turns the query string into the filters documentRepository.buildSearchQuery expects.
function parseSearchFilters(query = {}) {
  const filters = {
    genres: readGenres(query),
    yearFrom: readYear(query, 'yearFrom'),
    yearTo: readYear(query, 'yearTo'),
    word: readWord(query),
  };
  for (const column of TEXT_FILTER_COLUMNS) filters[column] = readText(query, column);

  if (filters.yearFrom !== null && filters.yearTo !== null && filters.yearFrom > filters.yearTo) {
    throw new ValidationError('yearFrom must not be greater than yearTo');
  }
  return filters;
}

// ---------- XML backup (xmlController) ----------

// PostgreSQL error class 22 (bad data, e.g. "abc" as an id) or 23 (broken rule,
// e.g. an occurrence of a missing word): the backup file is wrong, not the server.
function isBadBackupData(err) {
  return /^2[23]/.test(err.code);
}

module.exports = { parseSearchFilters, isBadBackupData };
