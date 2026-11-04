'use strict';

const { TEXT_FILTER_COLUMNS } = require('#utils/constants');
const { escapeLikePattern, createParams } = require('#utils/sql');

const RESULT_COLUMNS = [
  'id', 'file_name', 'title', 'author', 'composer', 'performer',
  'album', 'publication_year', 'genre', 'upload_date',
];

function buildSearchQuery(filters) {
  const { values, param } = createParams();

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

// Without a limit every match is returned (the UI ranks the whole result list).
async function findDocuments(db, filters, { limit, offset = 0 } = {}) {
  const { text, values } = buildSearchQuery(filters);
  const pageValues = [...values, limit ?? null, offset];
  const result = await db.query(
    `${text} LIMIT $${pageValues.length - 1} OFFSET $${pageValues.length}`,
    pageValues
  );
  return result.rows;
}

const distinctValues = (column) =>
  `(SELECT coalesce(array_agg(DISTINCT ${column} ORDER BY ${column}), '{}')
      FROM documents
     WHERE ${column} IS NOT NULL AND btrim(${column}) <> '') AS ${column}`;

async function getSearchFacets(db) {
  const result = await db.query(
    `SELECT ${[...TEXT_FILTER_COLUMNS, 'genre'].map(distinctValues).join(',\n            ')},
            (SELECT min(publication_year) FROM documents) AS min_year,
            (SELECT max(publication_year) FROM documents) AS max_year`
  );
  const { genre, min_year: minYear, max_year: maxYear, ...textValues } = result.rows[0];
  return { ...textValues, genres: genre, years: { min: minYear, max: maxYear } };
}

module.exports = { buildSearchQuery, findDocuments, getSearchFacets };
