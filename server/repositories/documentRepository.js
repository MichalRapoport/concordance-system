'use strict';

// `overridingSystemValue` lets the rows carry their own values for a
// GENERATED ALWAYS identity column (used when restoring a backup).
function buildBulkInsert(table, columns, rows, conflictClause = '', overridingSystemValue = false) {
  const values = [];
  const rowPlaceholders = rows.map((row) => {
    const columnPlaceholders = row.map((value) => {
      values.push(value);
      return `$${values.length}`;
    });
    return `(${columnPlaceholders.join(',')})`;
  });
  const overriding = overridingSystemValue ? 'OVERRIDING SYSTEM VALUE ' : '';
  const text =
    `INSERT INTO ${table} (${columns.join(',')}) ${overriding}VALUES ${rowPlaceholders.join(',')} ${conflictClause}`.trim();
  return { text, values };
}

async function bulkInsert(
  client,
  table,
  columns,
  rows,
  { batchSize = 1000, conflictClause = '', overridingSystemValue = false } = {}
) {
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize);
    const { text, values } = buildBulkInsert(table, columns, batch, conflictClause, overridingSystemValue);
    await client.query(text, values);
  }
}

async function insertDocument(client, { fileName, filePath, title, author, composer, performer, album, publicationYear, genre, source }) {
  const columns = ['file_name', 'file_path', 'title', 'author', 'composer', 'performer', 'album', 'publication_year', 'genre', 'source'];
  const values = [fileName, filePath, title ?? null, author ?? null, composer ?? null, performer ?? null, album ?? null, publicationYear, genre ?? null, source ?? null];
  const result = await client.query(
    `INSERT INTO documents (${columns.join(',')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(',')}) RETURNING id`,
    values
  );
  return result.rows[0];
}

async function insertDocumentLines(client, docId, lines) {
  await bulkInsert(
    client,
    'document_lines',
    ['doc_id', 'line_num', 'page_num', 'paragraph_num', 'stanza_num', 'line_in_stanza'],
    lines.map((line) => [docId, line.line_num, line.page_num, line.paragraph_num, line.stanza_num, line.line_in_stanza])
  );
}

async function upsertWords(client, wordTexts) {
  await bulkInsert(
    client,
    'words',
    ['word_text', 'stem_text'],
    wordTexts.map((text) => [text, text]),
    { batchSize: 500, conflictClause: 'ON CONFLICT (word_text) DO NOTHING' }
  );
}

async function findWordsByTexts(client, wordTexts) {
  const result = await client.query(
    'SELECT id, word_text FROM words WHERE word_text = ANY($1::varchar[])',
    [wordTexts]
  );
  return new Map(result.rows.map((row) => [row.word_text, row.id]));
}

async function insertOccurrences(client, occurrences) {
  await bulkInsert(
    client,
    'occurrences',
    ['doc_id', 'word_id', 'token_order', 'line_num', 'sentence_num'],
    occurrences
  );
}

async function deleteDocumentById(client, docId) {
  const result = await client.query('DELETE FROM documents WHERE id = $1', [docId]);
  return result.rowCount > 0;
}

module.exports = {
  bulkInsert,
  insertDocument,
  insertDocumentLines,
  upsertWords,
  findWordsByTexts,
  insertOccurrences,
  deleteDocumentById,
};
