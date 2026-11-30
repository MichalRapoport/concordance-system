'use strict';

const { query } = require('../config/db');

const TEXT_FILTER_COLUMNS = ['title', 'author', 'composer', 'performer', 'album'];

const RESULT_COLUMNS = [
  'id', 'file_name', 'file_path', 'title', 'author', 'composer', 'performer',
  'album', 'publication_year', 'genre', 'upload_date',
];

const pool = { query };

function escapeLikePattern(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

function buildSearchQuery(filters) {
  const values = [];
  const param = (value) => { values.push(value); return `$${values.length}`; };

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

  const text = `SELECT ${RESULT_COLUMNS.map((col) => `d.${col}`).join(', ')}, ${matchCountColumn}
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

const distinctValues = (column) =>
  `(SELECT coalesce(array_agg(DISTINCT ${column} ORDER BY ${column}), '{}')
      FROM documents
     WHERE ${column} IS NOT NULL AND btrim(${column}) <> '') AS ${column}`;

async function getSearchFacets(db = pool) {
  const result = await db.query(
    `SELECT ${[...TEXT_FILTER_COLUMNS, 'genre'].map(distinctValues).join(',\n            ')},
            (SELECT min(publication_year) FROM documents) AS min_year,
            (SELECT max(publication_year) FROM documents) AS max_year,
            (SELECT count(*)::int FROM documents) AS document_count`
  );
  const {
    genre,
    min_year: minYear,
    max_year: maxYear,
    document_count: documentCount,
    ...textValues
  } = result.rows[0];
  return { ...textValues, genres: genre, years: { min: minYear, max: maxYear }, documentCount };
}

module.exports = { TEXT_FILTER_COLUMNS, buildSearchQuery, findDocuments, getSearchFacets };
