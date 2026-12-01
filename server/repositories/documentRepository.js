'use strict';

// SQL for the documents table and for loading a text's lines, words and occurrences.
// Every function takes `client`: a transaction's connection, or the db module.

const { bulkInsert } = require('./bulkInsert');

// Metadata columns a user can search with free text.
const TEXT_FILTER_COLUMNS = ['title', 'author', 'composer', 'performer', 'album'];

const SEARCH_RESULT_COLUMNS = [
  'id', 'file_name', 'file_path', 'title', 'author', 'composer', 'performer',
  'album', 'publication_year', 'genre', 'upload_date',
];

// ---------- load / delete ----------

async function insertDocument(client, document) {
  const result = await client.query(
    `INSERT INTO documents
       (file_name, file_path, title, author, composer, performer, album, publication_year, genre, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [
      document.fileName, document.filePath, document.title, document.author, document.composer,
      document.performer, document.album, document.publicationYear, document.genre, document.source,
    ]
  );
  return result.rows[0].id;
}

async function insertLines(client, docId, lines) {
  await bulkInsert(
    client,
    'document_lines',
    ['doc_id', 'line_num', 'page_num', 'paragraph_num', 'stanza_num', 'line_in_stanza'],
    lines.map((line) => [docId, line.line_num, line.page_num, line.paragraph_num, line.stanza_num, line.line_in_stanza])
  );
}

// Adds the words that are not in the words table yet.
async function insertNewWords(client, wordTexts) {
  await bulkInsert(client, 'words', ['word_text', 'stem_text'], wordTexts.map((text) => [text, text]), {
    batchSize: 500,
    conflictClause: 'ON CONFLICT (word_text) DO NOTHING',
  });
}

// A Map from word text to its id.
async function findWordIds(client, wordTexts) {
  const result = await client.query('SELECT id, word_text FROM words WHERE word_text = ANY($1::varchar[])', [wordTexts]);
  return new Map(result.rows.map((row) => [row.word_text, row.id]));
}

// `occurrences` are rows of [doc_id, word_id, token_order, line_num, sentence_num].
async function insertOccurrences(client, occurrences) {
  await bulkInsert(client, 'occurrences', ['doc_id', 'word_id', 'token_order', 'line_num', 'sentence_num'], occurrences);
}

async function findDocumentById(client, docId) {
  const result = await client.query('SELECT id, file_name, file_path, title FROM documents WHERE id = $1', [docId]);
  return result.rows[0] ?? null;
}

// True when a row was deleted. Its lines and occurrences go with it (ON DELETE CASCADE).
async function deleteDocumentById(client, docId) {
  const result = await client.query('DELETE FROM documents WHERE id = $1', [docId]);
  return result.rowCount > 0;
}

// ---------- search ----------

// "50%_off" must match literally inside ILIKE, so its wildcards are escaped.
function escapeLike(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

// Builds the search SQL from the filters. User values always go in `values`
// as parameters, never into the SQL text.
function buildSearchQuery(filters) {
  const values = [];
  const param = (value) => {
    values.push(value);
    return `$${values.length}`;
  };

  const conditions = [];
  for (const column of TEXT_FILTER_COLUMNS) {
    if (filters[column]) conditions.push(`d.${column} ILIKE ${param(`%${escapeLike(filters[column])}%`)}`);
  }
  if (filters.genres.length > 0) conditions.push(`d.genre = ANY(${param(filters.genres)}::varchar[])`);
  if (filters.yearFrom !== null) conditions.push(`d.publication_year >= ${param(filters.yearFrom)}`);
  if (filters.yearTo !== null) conditions.push(`d.publication_year <= ${param(filters.yearTo)}`);

  // With a word: only documents that contain it, most matches first.
  const wordJoin = filters.word
    ? `JOIN (SELECT o.doc_id, count(*)::int AS match_count
               FROM occurrences o
               JOIN words w ON w.id = o.word_id
              WHERE w.word_text = ${param(filters.word)}
              GROUP BY o.doc_id) matches ON matches.doc_id = d.id`
    : '';
  const matchCount = filters.word ? 'matches.match_count' : 'NULL::int AS match_count';
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = filters.word ? 'matches.match_count DESC, d.title NULLS LAST, d.id' : 'd.title NULLS LAST, d.id';

  const text = `SELECT ${SEARCH_RESULT_COLUMNS.map((column) => `d.${column}`).join(', ')}, ${matchCount}
                  FROM documents d ${wordJoin}
                  ${where}
                 ORDER BY ${orderBy}`;
  return { text, values };
}

async function searchDocuments(client, filters) {
  const { text, values } = buildSearchQuery(filters);
  const result = await client.query(text, values);
  return result.rows;
}

// The values the search form offers: every distinct title, author, ..., genre,
// the year range and the number of documents.
async function fetchSearchFacets(client) {
  const distinctValues = (column) =>
    `(SELECT coalesce(array_agg(DISTINCT ${column} ORDER BY ${column}), '{}')
        FROM documents
       WHERE ${column} IS NOT NULL AND btrim(${column}) <> '') AS ${column}`;

  const result = await client.query(
    `SELECT ${[...TEXT_FILTER_COLUMNS, 'genre'].map(distinctValues).join(', ')},
            (SELECT min(publication_year) FROM documents) AS min_year,
            (SELECT max(publication_year) FROM documents) AS max_year,
            (SELECT count(*)::int FROM documents) AS document_count`
  );
  const { genre, min_year, max_year, document_count, ...textValues } = result.rows[0];
  return { ...textValues, genres: genre, years: { min: min_year, max: max_year }, documentCount: document_count };
}

module.exports = {
  TEXT_FILTER_COLUMNS,
  insertDocument,
  insertLines,
  insertNewWords,
  findWordIds,
  insertOccurrences,
  findDocumentById,
  deleteDocumentById,
  buildSearchQuery,
  searchDocuments,
  fetchSearchFacets,
};
