'use strict';

const { query } = require('#config/db');
const { normalizeWord } = require('#utils/textTokenizer');
const { ValidationError } = require('#utils/errors');
const { logger } = require('#utils/logger');

// Free-text metadata columns, matched as case-insensitive substrings.
const TEXT_FILTER_COLUMNS = ['title', 'author', 'composer', 'performer', 'album'];

const RESULT_COLUMNS = [
  'id',
  'file_name',
  'title',
  'author',
  'composer',
  'performer',
  'album',
  'publication_year',
  'genre',
  'upload_date',
];

// Default executor: the shared pool. Tests pass a transaction client instead.
const pool = { query };

// Express' query parser turns `?a=1&a=2` or `?a[x]=1` into arrays/objects,
// so scalar filters must be checked to be plain strings.
function readOptionalString(params, key) {
  const raw = params[key];
  if (raw === undefined) return null;
  if (typeof raw !== 'string') {
    throw new ValidationError(`${key} must be a single value`);
  }
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

function readOptionalYear(params, key) {
  const raw = readOptionalString(params, key);
  if (raw === null) return null;
  const year = Number(raw);
  if (!Number.isInteger(year)) {
    throw new ValidationError(`${key} must be an integer`);
  }
  return year;
}

// Genre accepts one value or many (`?genre=pop&genre=rock`).
function readGenres(params) {
  const raw = params.genre;
  if (raw === undefined) return [];
  const values = Array.isArray(raw) ? raw : [raw];
  if (!values.every((value) => typeof value === 'string')) {
    throw new ValidationError('genre must be a string or a list of strings');
  }
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

// Normalize the searched word exactly like the tokenizer did at load time,
// so "Hello," finds documents containing "hello".
function readWord(params) {
  const raw = readOptionalString(params, 'word');
  if (raw === null) return null;
  if (/\s/.test(raw)) {
    throw new ValidationError('word must be a single word');
  }
  const word = normalizeWord(raw);
  if (word === '') {
    throw new ValidationError('word must contain a letter or digit');
  }
  return word;
}

// Validate raw request query params into a filters object. Absent or blank
// filters come back as null / [] and are ignored by the query builder.
function parseSearchFilters(params = {}) {
  const filters = {
    ...Object.fromEntries(
      TEXT_FILTER_COLUMNS.map((column) => [column, readOptionalString(params, column)])
    ),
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

// Escape LIKE wildcards so user input is matched literally.
function escapeLikePattern(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

// Build one parameterized SELECT combining every active filter with AND.
// Column names come only from the fixed lists above; every user value is a
// $n placeholder.
function buildSearchQuery(filters) {
  const values = [];
  const param = (value) => {
    values.push(value);
    return `$${values.length}`;
  };

  const conditions = [];
  for (const column of TEXT_FILTER_COLUMNS) {
    if (filters[column]) {
      conditions.push(`d.${column} ILIKE ${param(`%${escapeLikePattern(filters[column])}%`)}`);
    }
  }
  if (filters.genres.length > 0) {
    conditions.push(`d.genre = ANY(${param(filters.genres)}::varchar[])`);
  }
  if (filters.yearFrom !== null) {
    conditions.push(`d.publication_year >= ${param(filters.yearFrom)}`);
  }
  if (filters.yearTo !== null) {
    conditions.push(`d.publication_year <= ${param(filters.yearTo)}`);
  }

  // The word filter is an inner join on per-document match counts, so it both
  // restricts the result set and supplies match_count for ranking.
  const wordJoin = filters.word
    ? `JOIN (SELECT o.doc_id, count(*)::int AS match_count
               FROM occurrences o
               JOIN words w ON w.id = o.word_id
              WHERE w.word_text = ${param(filters.word)}
              GROUP BY o.doc_id) matches ON matches.doc_id = d.id`
    : '';
  const matchCountColumn = filters.word ? 'matches.match_count' : 'NULL::int AS match_count';
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = filters.word
    ? 'matches.match_count DESC, d.title NULLS LAST, d.id'
    : 'd.title NULLS LAST, d.id';

  const text = `SELECT ${RESULT_COLUMNS.map((column) => `d.${column}`).join(', ')}, ${matchCountColumn}
                  FROM documents d ${wordJoin}
                  ${whereClause}
                 ORDER BY ${orderBy}`;
  return { text, values };
}

async function findDocuments(filters, db = pool) {
  const { text, values } = buildSearchQuery(filters);
  const result = await db.query(text, values);
  return result.rows;
}

// Distinct values of a column, sorted, for a filter dropdown.
const distinctValues = (column) =>
  `(SELECT coalesce(array_agg(DISTINCT ${column} ORDER BY ${column}), '{}')
      FROM documents
     WHERE ${column} IS NOT NULL AND btrim(${column}) <> '') AS ${column}`;

// Values the UI needs to render the filter bar: the options of every
// pick-from-list filter, plus the year range.
async function getSearchFacets(db = pool) {
  const result = await db.query(
    `SELECT ${[...TEXT_FILTER_COLUMNS, 'genre'].map(distinctValues).join(',\n            ')},
            (SELECT min(publication_year) FROM documents) AS min_year,
            (SELECT max(publication_year) FROM documents) AS max_year`
  );
  const { genre, min_year: minYear, max_year: maxYear, ...textValues } = result.rows[0];
  return { ...textValues, genres: genre, years: { min: minYear, max: maxYear } };
}

// GET /api/documents/search
async function searchDocuments(req, res) {
  try {
    const filters = parseSearchFilters(req.query);
    const documents = await findDocuments(filters);
    res.json({ ok: true, documents });
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    logger.error('Document search failed:', error.message);
    res.status(500).json({ ok: false, error: 'document search failed' });
  }
}

// GET /api/documents/facets
async function listSearchFacets(req, res) {
  try {
    const facets = await getSearchFacets();
    res.json({ ok: true, facets });
  } catch (error) {
    logger.error('Loading search facets failed:', error.message);
    res.status(500).json({ ok: false, error: 'loading search facets failed' });
  }
}

module.exports = {
  searchDocuments,
  listSearchFacets,
  parseSearchFilters,
  buildSearchQuery,
  findDocuments,
  getSearchFacets,
};
