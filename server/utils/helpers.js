'use strict';

// Helper functions the controllers use to read a request.
// Controllers keep only the handlers: read input → call the service → answer.

const { normalizeWord } = require('./textTokenizer');
const { ValidationError, parsePositiveInt, parseNonNegativeInt } = require('./http');
const { TEXT_FILTER_COLUMNS } = require('../repositories/documentRepository');
const { MODES } = require('../services/positionService');

// ---------- shared ----------

// An optional id from the query string: undefined when it is not given.
// Throws ValidationError when it is given but is not a positive whole number.
function readOptionalId(query, key) {
  if (query[key] === undefined) return undefined;
  const id = parsePositiveInt(query[key]);
  if (id === null) throw new ValidationError(`${key} must be a positive integer`, key);
  return id;
}

// A required id (e.g. from the URL /groups/:id). Throws ValidationError if it
// is not a positive whole number.
function readId(source, key) {
  const id = parsePositiveInt(source[key]);
  if (id === null) throw new ValidationError(`${key} must be a positive integer`, key);
  return id;
}

// A required, trimmed text value of at most `maxLength` characters.
function readRequiredText(source, key, maxLength = 255) {
  const value = typeof source[key] === 'string' ? source[key].trim() : '';
  if (value === '') throw new ValidationError(`${key} is required`, key);
  if (value.length > maxLength) throw new ValidationError(`${key} must not exceed ${maxLength} characters`, key);
  return value;
}

// An optional trimmed text value, or null when it is missing or blank.
function readOptionalText(source, key) {
  return typeof source[key] === 'string' ? source[key].trim() || null : null;
}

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

// ---------- word index (wordController) ----------

const MAX_WORD_LENGTH = 200;

// The word from the URL, lower-cased like the stored words.
function readWordParam(params) {
  const word = (params.wordText || '').toLowerCase();
  if (word.length === 0 || word.length > MAX_WORD_LENGTH) {
    throw new ValidationError(`wordText must be between 1 and ${MAX_WORD_LENGTH} characters`, 'wordText');
  }
  return word;
}

// ---------- keyword in context (kwicController) ----------

const DEFAULT_CONTEXT_LINES = 2;
const MAX_CONTEXT_LINES = 10;

// Which word to show (doc_id + token_order) and how many lines around it.
function readKwicQuery(query) {
  const docId = parsePositiveInt(query.doc_id);
  if (docId === null) throw new ValidationError('doc_id must be a positive integer', 'doc_id');

  const tokenOrder = parsePositiveInt(query.token_order);
  if (tokenOrder === null) throw new ValidationError('token_order must be a positive integer', 'token_order');

  const context = query.context === undefined ? DEFAULT_CONTEXT_LINES : parseNonNegativeInt(query.context);
  if (context === null || context > MAX_CONTEXT_LINES) {
    throw new ValidationError(`context must be an integer between 0 and ${MAX_CONTEXT_LINES}`, 'context');
  }
  return { docId, tokenOrder, context };
}

// ---------- find by position (positionController) ----------

// The position to look up. Either by running number:
//   ?doc_id=1&mode=page&token_order=87
// or by coordinates, with an optional word number:
//   ?doc_id=1&mode=page&page=2&line=5[&word=3]
//   ?doc_id=1&mode=paragraph&paragraph=3&sentence=2[&word=4]
function readPositionQuery(query) {
  const docId = readId(query, 'doc_id');

  const mode = query.mode ?? 'page';
  if (!Object.hasOwn(MODES, mode)) throw new ValidationError('mode must be "page" or "paragraph"', 'mode');

  if (query.token_order !== undefined) {
    const tokenOrder = parsePositiveInt(query.token_order);
    if (tokenOrder === null) throw new ValidationError('token_order must be a positive integer', 'word');
    return { docId, mode, tokenOrder };
  }

  const [outerName, innerName] = MODES[mode].params;
  const outer = readId(query, outerName);
  const inner = readId(query, innerName);
  const word = query.word === undefined || query.word === '' ? null : readId(query, 'word');
  return { docId, mode, outer, inner, word };
}

// ---------- phrase search (phraseController) ----------

// Caps the raw text; phraseService then allows at most 20 words.
const MAX_PHRASE_LENGTH = 500;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

// ?q=love%20you[&doc_id=1][&limit=25][&offset=0]
// q is the phrase; doc_id limits the search to one text; limit/offset pick the page.
function readPhraseQuery(query) {
  const text = query.q;
  if (typeof text !== 'string') throw new ValidationError('q is required', 'q');
  if (text.length > MAX_PHRASE_LENGTH) {
    throw new ValidationError(`q must not exceed ${MAX_PHRASE_LENGTH} characters`, 'q');
  }

  const docId = query.doc_id === undefined || query.doc_id === '' ? null : readId(query, 'doc_id');

  const limit = query.limit === undefined ? DEFAULT_PAGE_SIZE : parsePositiveInt(query.limit);
  if (limit === null || limit > MAX_PAGE_SIZE) {
    throw new ValidationError(`limit must be an integer between 1 and ${MAX_PAGE_SIZE}`, 'limit');
  }

  const offset = query.offset === undefined ? 0 : parseNonNegativeInt(query.offset);
  if (offset === null) throw new ValidationError('offset must be a non-negative integer', 'offset');

  return { text, docId, limit, offset };
}

// ---------- statistics (statisticsController) ----------

const DEFAULT_TOP_WORDS = 25;
const MAX_TOP_WORDS = 100;

// ?docId=1 (optional: one text) and ?freqLimit=25 (how many top words).
function readStatisticsQuery(query) {
  const docId = readOptionalId(query, 'docId');

  const freqLimit = query.freqLimit === undefined ? DEFAULT_TOP_WORDS : parsePositiveInt(query.freqLimit);
  if (freqLimit === null || freqLimit > MAX_TOP_WORDS) {
    throw new ValidationError(`frequency results limit must be between 1 and ${MAX_TOP_WORDS}`, 'freqLimit');
  }
  return { docId, freqLimit };
}

// ---------- XML backup (xmlController) ----------

// PostgreSQL error class 22 (bad data, e.g. "abc" as an id) or 23 (broken rule,
// e.g. an occurrence of a missing word): the backup file is wrong, not the server.
function isBadBackupData(err) {
  return /^2[23]/.test(err.code);
}

module.exports = {
  readId,
  readOptionalId,
  readRequiredText,
  readOptionalText,
  parseSearchFilters,
  readWordParam,
  readKwicQuery,
  readPositionQuery,
  readPhraseQuery,
  readStatisticsQuery,
  isBadBackupData,
};
