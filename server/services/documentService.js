'use strict';

const { getConnection } = require('#config/db');
const { tokenize, distinctWords } = require('#utils/textTokenizer');
const { ValidationError, NotFoundError, ConflictError } = require('#utils/errors');
const { PG_ERRORS } = require('#utils/constants');
const repo = require('#repositories/documentRepository');

const MIN_PUBLICATION_YEAR = 0;

function coercePublicationYear(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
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

async function runInTransaction(injectedClient, fn) {
  if (injectedClient) return fn(injectedClient);
  const client = await getConnection();
  let releaseError;
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (rollbackErr) { releaseError = rollbackErr; }
    throw err;
  } finally {
    client.release(releaseError);
  }
}

async function insertDocumentOrConflict(client, document) {
  try {
    return await repo.insertDocument(client, document);
  } catch (err) {
    if (err.code === PG_ERRORS.UNIQUE_VIOLATION) {
      throw new ConflictError('document already loaded (duplicate file_path)');
    }
    throw err;
  }
}

async function loadDocument({ fileName, filePath, content, metadata }, injectedClient = null) {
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

  return runInTransaction(injectedClient, async (client) => {
    const { id: documentId } = await insertDocumentOrConflict(client, {
      fileName, filePath,
      title: metadata.title ?? null,
      author: metadata.author ?? null,
      composer: metadata.composer ?? null,
      performer: metadata.performer ?? null,
      album: metadata.album ?? null,
      publicationYear,
      genre: metadata.genre ?? null,
      source: metadata.source ?? null,
    });

    await repo.insertDocumentLines(client, documentId, lines);

    const distinctWordTexts = distinctWords(tokens).sort();
    await repo.upsertWords(client, distinctWordTexts);
    const wordIdByText = await repo.findWordsByTexts(client, distinctWordTexts);

    await repo.insertOccurrences(
      client,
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
  });
}

async function deleteDocument(docId, injectedClient = null) {
  const deleted = await runInTransaction(injectedClient, (client) => repo.deleteDocumentById(client, docId));
  if (!deleted) throw new NotFoundError('document not found');
}

module.exports = { loadDocument, deleteDocument };
