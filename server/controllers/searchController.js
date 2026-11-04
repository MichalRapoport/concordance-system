'use strict';

const { logger } = require('#utils/logger');
const { ValidationError } = require('#utils/errors');
const { normalizeWord } = require('#utils/textTokenizer');
const { searchDocuments: searchDocumentsSvc, getSearchFacets: getSearchFacetsSvc } = require('#services/searchService');

const TEXT_FILTER_COLUMNS = ['title', 'author', 'composer', 'performer', 'album'];

function readOptionalString(params, key) {
  const raw = params[key];
  if (raw === undefined) return null;
  if (typeof raw !== 'string') throw new ValidationError(`${key} must be a single value`);
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

function readOptionalYear(params, key) {
  const raw = readOptionalString(params, key);
  if (raw === null) return null;
  const year = Number(raw);
  if (!Number.isInteger(year)) throw new ValidationError(`${key} must be an integer`);
  return year;
}

function readGenres(params) {
  const raw = params.genre;
  if (raw === undefined) return [];
  const values = Array.isArray(raw) ? raw : [raw];
  if (!values.every((value) => typeof value === 'string')) {
    throw new ValidationError('genre must be a string or a list of strings');
  }
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function readWord(params) {
  const raw = readOptionalString(params, 'word');
  if (raw === null) return null;
  if (/\s/.test(raw)) throw new ValidationError('word must be a single word');
  const word = normalizeWord(raw);
  if (word === '') throw new ValidationError('word must contain a letter or digit');
  return word;
}

function parseSearchFilters(params = {}) {
  const filters = {
    ...Object.fromEntries(TEXT_FILTER_COLUMNS.map((col) => [col, readOptionalString(params, col)])),
    genres: readGenres(params),
    yearFrom: readOptionalYear(params, 'yearFrom'),
    yearTo: readOptionalYear(params, 'yearTo'),
    word: readWord(params),
  };
  if (filters.yearFrom !== null && filters.yearTo !== null && filters.yearFrom > filters.yearTo) {
    throw new ValidationError('yearFrom must not be greater than yearTo');
  }
  return filters;
}

async function searchDocuments(req, res) {
  try {
    const filters = parseSearchFilters(req.query);
    const documents = await searchDocumentsSvc(filters);
    res.json({ ok: true, documents });
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    logger.error('Document search failed:', error.message);
    res.status(500).json({ ok: false, error: 'document search failed' });
  }
}

async function listSearchFacets(req, res) {
  try {
    const facets = await getSearchFacetsSvc();
    res.json({ ok: true, facets });
  } catch (error) {
    logger.error('Loading search facets failed:', error.message);
    res.status(500).json({ ok: false, error: 'loading search facets failed' });
  }
}

module.exports = { searchDocuments, listSearchFacets, parseSearchFilters };
