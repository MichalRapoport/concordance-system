'use strict';

const { ValidationError } = require('#utils/errors');
const { PAGINATION, TEXT_FILTER_COLUMNS } = require('#utils/constants');
const { optionalPage, optionalString, optionalInteger } = require('#utils/validation');
const { normalizeWord } = require('#utils/textTokenizer');
const searchService = require('#services/searchService');

function readGenres(raw) {
  if (raw === undefined) return [];
  const values = Array.isArray(raw) ? raw : [raw];
  if (!values.every((value) => typeof value === 'string')) {
    throw new ValidationError('genre must be a string or a list of strings');
  }
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function readWord(raw) {
  const text = optionalString(raw, 'word');
  if (text === null) return null;
  if (/\s/.test(text)) throw new ValidationError('word must be a single word');
  const word = normalizeWord(text);
  if (word === '') throw new ValidationError('word must contain a letter or digit');
  return word;
}

function parseSearchFilters(params = {}) {
  const filters = {
    ...Object.fromEntries(TEXT_FILTER_COLUMNS.map((col) => [col, optionalString(params[col], col)])),
    genres: readGenres(params.genre),
    yearFrom: optionalInteger(params.yearFrom, 'yearFrom'),
    yearTo: optionalInteger(params.yearTo, 'yearTo'),
    word: readWord(params.word),
  };
  if (filters.yearFrom !== null && filters.yearTo !== null && filters.yearFrom > filters.yearTo) {
    throw new ValidationError('yearFrom must not be greater than yearTo');
  }
  return filters;
}

async function searchDocuments(req, res) {
  const filters = parseSearchFilters(req.query);
  const page = optionalPage(req.query, PAGINATION.MAX_LIMIT);
  res.json({ ok: true, documents: await searchService.searchDocuments(filters, page) });
}

async function listSearchFacets(req, res) {
  res.json({ ok: true, facets: await searchService.getSearchFacets() });
}

module.exports = { searchDocuments, listSearchFacets, parseSearchFilters };
