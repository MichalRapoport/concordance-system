'use strict';

const { bulkInsert } = require('#repositories/bulkInsert');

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

async function findDocumentById(client, docId) {
  const result = await client.query(
    'SELECT id, file_name, file_path, title FROM documents WHERE id = $1',
    [docId]
  );
  return result.rows[0] ?? null;
}

async function deleteDocumentById(client, docId) {
  const result = await client.query('DELETE FROM documents WHERE id = $1', [docId]);
  return result.rowCount > 0;
}

module.exports = {
  insertDocument,
  insertDocumentLines,
  upsertWords,
  findWordsByTexts,
  insertOccurrences,
  findDocumentById,
  deleteDocumentById,
};
