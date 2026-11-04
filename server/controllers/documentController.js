'use strict';

const { getConnection } = require('#config/db');
const { tokenize, distinctWords } = require('#utils/textTokenizer');
const { logger } = require('#utils/logger');
const { ValidationError } = require('#utils/errors');

const MIN_PUBLICATION_YEAR = 0;

// Coerce an optional publication_year into an integer within the accepted
// range (MIN_PUBLICATION_YEAR..current year), or null when absent. A future
// year is impossible, so the upper bound is the current year rather than a
// fixed far-future value. Throws ValidationError so the route returns 400.
function coercePublicationYear(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  const year = Number(raw);
  if (!Number.isInteger(year)) {
    throw new ValidationError('publication_year must be an integer');
  }
  const currentYear = new Date().getFullYear();
  if (year < MIN_PUBLICATION_YEAR || year > currentYear) {
    throw new ValidationError(
      `publication_year must be between ${MIN_PUBLICATION_YEAR} and ${currentYear}`
    );
  }
  return year;
}

// Optional document metadata columns (song-lyrics type).
const METADATA_COLUMNS = [
  'title',
  'author',
  'composer',
  'performer',
  'album',
  'publication_year',
  'genre',
  'source',
];

// Build a single parameterized multi-row INSERT. Every value becomes a $n
// placeholder, so caller-supplied data can never be interpreted as SQL.
function buildBulkInsert(table, columns, rows, conflictClause = '') {
  const values = [];
  const rowPlaceholders = rows.map((row) => {
    const columnPlaceholders = row.map((value) => {
      values.push(value);
      return `$${values.length}`;
    });
    return `(${columnPlaceholders.join(',')})`;
  });
  const text =
    `INSERT INTO ${table} (${columns.join(',')}) VALUES ${rowPlaceholders.join(',')} ${conflictClause}`.trim();
  return { text, values };
}

// Insert rows in batches to stay well under Postgres' 65535-parameter limit.
async function bulkInsert(
  client,
  table,
  columns,
  rows,
  { batchSize = 1000, conflictClause = '' } = {}
) {
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize);
    const { text, values } = buildBulkInsert(table, columns, batch, conflictClause);
    await client.query(text, values);
  }
}

// Core transactional load. The caller owns BEGIN/COMMIT/ROLLBACK on `client`.
// Never writes frequency_count — that is the word_frequencies VIEW, derived
// from occurrences.
async function loadDocument(client, { fileName, filePath, content, metadata }) {
  metadata = metadata ?? {};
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

  const publicationYear = coercePublicationYear(metadata.publication_year);

  const documentColumns = ['file_name', 'file_path', ...METADATA_COLUMNS];
  const documentValues = [
    fileName,
    filePath,
    metadata.title ?? null,
    metadata.author ?? null,
    metadata.composer ?? null,
    metadata.performer ?? null,
    metadata.album ?? null,
    publicationYear,
    metadata.genre ?? null,
    metadata.source ?? null,
  ];
  const insertedDocument = await client.query(
    `INSERT INTO documents (${documentColumns.join(',')})
     VALUES (${documentColumns.map((_, index) => `$${index + 1}`).join(',')}) RETURNING id`,
    documentValues
  );
  const documentId = insertedDocument.rows[0].id;

  await bulkInsert(
    client,
    'document_lines',
    ['doc_id', 'line_num', 'page_num', 'paragraph_num', 'stanza_num', 'line_in_stanza'],
    lines.map((line) => [
      documentId,
      line.line_num,
      line.page_num,
      line.paragraph_num,
      line.stanza_num,
      line.line_in_stanza,
    ])
  );

  // Dedupe against the corpus-wide lexicon: insert distinct words, ignore any
  // already present from an earlier document, then read back their ids.
  // Sorted so concurrent uploads lock overlapping words in the same order
  // (first-appearance order can deadlock two transactions).
  const distinctWordTexts = distinctWords(tokens).sort();
  await bulkInsert(
    client,
    'words',
    ['word_text', 'stem_text'],
    distinctWordTexts.map((wordText) => [wordText, wordText]),
    { batchSize: 500, conflictClause: 'ON CONFLICT (word_text) DO NOTHING' }
  );

  const wordRows = await client.query(
    `SELECT id, word_text FROM words WHERE word_text = ANY($1::varchar[])`,
    [distinctWordTexts]
  );
  const wordIdByText = new Map(wordRows.rows.map((row) => [row.word_text, row.id]));

  await bulkInsert(
    client,
    'occurrences',
    ['doc_id', 'word_id', 'token_order', 'line_num', 'sentence_num'],
    tokens.map((token) => [
      documentId,
      wordIdByText.get(token.word_text),
      token.token_order,
      token.line_num,
      token.sentence_num,
    ])
  );

  const lastLine = lines[lines.length - 1];
  return {
    doc_id: documentId,
    file_name: fileName,
    lines: lines.length,
    tokens: tokens.length,
    distinct_words: distinctWordTexts.length,
    pages: lastLine.page_num,
    paragraphs: lastLine.paragraph_num,
  };
}

// Express handler: owns the transaction for one upload request.
async function uploadDocument(req, res) {
  const { fileName, content, metadata } = req.body || {};
  const filePath = req.body?.filePath || fileName;

  let client;
  try {
    client = await getConnection();
  } catch (error) {
    logger.error('Document load failed (no DB connection):', error.message);
    return res.status(503).json({ ok: false, error: 'database unavailable' });
  }

  let releaseError;
  try {
    await client.query('BEGIN');
    const summary = await loadDocument(client, { fileName, filePath, content, metadata });
    await client.query('COMMIT');
    logger.info(
      `Loaded "${summary.file_name}" (doc_id ${summary.doc_id}): ${summary.lines} lines, ${summary.tokens} tokens`
    );
    res.status(201).json({ ok: true, document: summary });
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      releaseError = rollbackError;
    }

    if (error instanceof ValidationError) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    if (error.code === '23505') {
      return res
        .status(409)
        .json({ ok: false, error: 'document already loaded (duplicate file_path)' });
    }
    // 22001 string_data_right_truncation (value too long for column),
    // 23514 check_violation: both are bad client input, not server faults.
    if (error.code === '22001' || error.code === '23514') {
      return res.status(400).json({ ok: false, error: error.message });
    }
    logger.error('Document load failed:', error.message);
    return res.status(500).json({ ok: false, error: 'document load failed' });
  } finally {
    client.release(releaseError);
  }
}

async function deleteDocument(client, { docId }) {
  const result = await client.query('DELETE FROM documents WHERE id = $1', [docId]);
  return result.rowCount > 0;
}

async function removeDocument(req, res) {
  const docId = Number(req.params.id);
  if (!Number.isInteger(docId) || docId <= 0) {
    return res.status(400).json({ ok: false, error: 'invalid document id' });
  }
  let client;
  try {
    client = await getConnection();
  } catch (error) {
    logger.error('Document delete failed (no DB connection):', error.message);
    return res.status(503).json({ ok: false, error: 'database unavailable' });
  }
  let releaseError;
  try {
    await client.query('BEGIN');
    const deleted = await deleteDocument(client, { docId });
    await client.query('COMMIT');
    if (!deleted) return res.status(404).json({ ok: false, error: 'document not found' });
    res.json({ ok: true });
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (e) {
      releaseError = e;
    }
    logger.error('Document delete failed:', error.message);
    return res.status(500).json({ ok: false, error: 'delete failed' });
  } finally {
    client.release(releaseError);
  }
}

module.exports = { uploadDocument, loadDocument, deleteDocument, removeDocument };
