'use strict';

const { getConnection } = require('#config/db');
const { tokenize, distinctWords } = require('#utils/textTokenizer');

// A small typed error so the route can map validation failures to HTTP 400.
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

// Coerce an optional publication_year into an integer within the schema's
// allowed range (0..2100), or null when absent. Throws ValidationError on any
// non-integer or out-of-range value so the route can return HTTP 400 rather
// than leaking a raw Postgres error (22P02 invalid_text_representation /
// 23514 check_violation) as a 500.
function coercePublicationYear(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  const year = Number(raw);
  if (!Number.isInteger(year)) {
    throw new ValidationError('publication_year must be an integer');
  }
  if (year < 0 || year > 2100) {
    throw new ValidationError('publication_year must be between 0 and 2100');
  }
  return year;
}


// file_path are required; the rest are optional.
const METADATA_FIELDS = [
  'title', 'author', 'composer', 'performer', 'album',
  'publication_year', 'genre', 'source',
];

// Bulk-insert helper: builds a multi-row VALUES list with positional params.
// rows is an array of arrays (one per row); columns names the target columns.
// Returns { text, values } for a single parameterized INSERT.
function buildBulkInsert(table, columns, rows, conflict = '') {
  const values = [];
  const tuples = rows.map((row) => {
    const placeholders = row.map((_, c) => {
      values.push(row[c]);
      return `$${values.length}`;
    });
    return `(${placeholders.join(',')})`;
  });
  const text = `INSERT INTO ${table} (${columns.join(',')}) VALUES ${tuples.join(',')} ${conflict}`.trim();
  return { text, values };
}

// Insert in safe batches to stay well under Postgres' 65535-param limit.
async function bulkInsert(client, table, columns, rows, { batchSize = 1000, conflict = '' } = {}) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const slice = rows.slice(i, i + batchSize);
    const { text, values } = buildBulkInsert(table, columns, slice, conflict);
    await client.query(text, values);
  }
}

// Core transactional load. Expects an already-open client; the caller owns
// BEGIN/COMMIT/ROLLBACK. Returns a summary object. Does NOT write
// frequency_count — that is the word_frequencies VIEW, derived from occurrences.
async function loadDocument(client, { fileName, filePath, content, metadata = {} }) {
  if (!fileName || !filePath) {
    throw new ValidationError('fileName and filePath are required');
  }
  if (typeof content !== 'string' || content.trim() === '') {
    throw new ValidationError('content must be a non-empty string');
  }

  const { lines, tokens } = tokenize(content);
  if (lines.length === 0) {
    throw new ValidationError('document has no content lines to tokenize');
  }

  // Validate optional publication_year up front so bad client input maps to a
  // 400 (via ValidationError) instead of surfacing as a raw Postgres data/
  // constraint error (22P02 / 23514) that the route would treat as a 500.
  // The schema enforces CHECK (publication_year BETWEEN 0 AND 2100).
  const pubYear = coercePublicationYear(metadata.publication_year);

  // 1. documents
  const docCols = ['file_name', 'file_path', ...METADATA_FIELDS];
  const docVals = [
    fileName,
    filePath,
    metadata.title ?? null,
    metadata.author ?? null,
    metadata.composer ?? null,
    metadata.performer ?? null,
    metadata.album ?? null,
    pubYear,
    metadata.genre ?? null,
    metadata.source ?? null,
  ];
  const docInsert = await client.query(
    `INSERT INTO documents (${docCols.join(',')})
     VALUES (${docCols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING id`,
    docVals
  );
  const docId = docInsert.rows[0].id;

  // 2. document_lines
  await bulkInsert(
    client,
    'document_lines',
    ['doc_id', 'line_num', 'page_num', 'paragraph_num', 'stanza_num', 'line_in_stanza'],
    lines.map((l) => [docId, l.line_num, l.page_num, l.paragraph_num, l.stanza_num, l.line_in_stanza])
  );

  // 3. words — dedupe the corpus-wide lexicon. Insert distinct words, ignore
  //    conflicts (word already seen in a prior document), then read back ids.
  const distinct = distinctWords(tokens);
  await bulkInsert(
    client,
    'words',
    ['word_text', 'stem_text'],
    distinct.map((w) => [w, w]),
    { batchSize: 500, conflict: 'ON CONFLICT (word_text) DO NOTHING' }
  );

  // Build word_text -> id map for exactly the words in this document.
  const wordRows = await client.query(
    `SELECT id, word_text FROM words WHERE word_text = ANY($1::varchar[])`,
    [distinct]
  );
  const wordId = new Map(wordRows.rows.map((r) => [r.word_text, r.id]));

  // 4. occurrences
  await bulkInsert(
    client,
    'occurrences',
    ['doc_id', 'word_id', 'token_order', 'line_num', 'sentence_num'],
    tokens.map((t) => [docId, wordId.get(t.word_text), t.token_order, t.line_num, t.sentence_num])
  );

  return {
    doc_id: docId,
    file_name: fileName,
    lines: lines.length,
    tokens: tokens.length,
    distinct_words: distinct.length,
    pages: lines[lines.length - 1].page_num,
    paragraphs: lines[lines.length - 1].paragraph_num,
  };
}

// A small typed error so the route can map validation failures to HTTP 400.

// Express handler: owns the transaction for a real upload request.
async function uploadDocument(req, res) {
  const { fileName, content, metadata } = req.body || {};
  // Use the file name as the stored path unless a path is given.
  const filePath = (req.body && req.body.filePath) || fileName;

  const client = await getConnection();
  try {
    await client.query('BEGIN');
    const summary = await loadDocument(client, { fileName, filePath, content, metadata });
    await client.query('COMMIT');
    res.status(201).json({ ok: true, document: summary });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }

    if (err instanceof ValidationError) {
      return res.status(400).json({ ok: false, error: err.message });
    }
    // Unique violation on file_path -> the document was already loaded.
    if (err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'document already loaded (duplicate file_path)' });
    }
    console.error('Document load failed:', err.message);
    return res.status(500).json({ ok: false, error: 'document load failed' });
  } finally {
    client.release();
  }
}

module.exports = { uploadDocument, loadDocument, ValidationError };
