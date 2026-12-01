'use strict';

// Loading, deleting, reading and searching documents.
// The database holds the index of every text; the text itself is kept as a
// file on disk (utils/documentStorage) and documents.file_path points to it.

const db = require('../config/db');
const repo = require('../repositories/documentRepository');
const storage = require('../utils/documentStorage');
const { tokenize, distinctWords } = require('../utils/textTokenizer');
const { ValidationError, NotFoundError, ConflictError, PG_ERRORS } = require('../utils/http');
const { logger } = require('../utils/logger');

// An empty value means "no year". Otherwise a whole year from 0 up to this year.
function parseYear(value) {
  if (value === undefined || value === null || value === '') return null;
  const year = Number(value);
  if (!Number.isInteger(year)) throw new ValidationError('publication_year must be an integer');
  const currentYear = new Date().getFullYear();
  if (year < 0 || year > currentYear) {
    throw new ValidationError(`publication_year must be between 0 and ${currentYear}`);
  }
  return year;
}

// Splits the text into lines and words and stores them, all in one transaction.
// Returns a summary: doc_id, file name/path and how many lines, words, pages, ...
async function loadDocument({ fileName, filePath, content, metadata }, injectedClient = null) {
  if (!fileName || !filePath) throw new ValidationError('fileName and filePath are required');
  if (typeof content !== 'string' || content.trim() === '') {
    throw new ValidationError('content must be a non-empty string');
  }

  const { lines, tokens } = tokenize(content);
  if (lines.length === 0) throw new ValidationError('document has no content lines to tokenize');

  const meta = metadata ?? {};
  const publicationYear = parseYear(meta.publication_year);
  const wordTexts = distinctWords(tokens).sort();

  return db.withTransaction(async (client) => {
    const docId = await repo.insertDocument(client, {
      fileName,
      filePath,
      title: meta.title ?? null,
      author: meta.author ?? null,
      composer: meta.composer ?? null,
      performer: meta.performer ?? null,
      album: meta.album ?? null,
      publicationYear,
      genre: meta.genre ?? null,
      source: meta.source ?? null,
    });

    await repo.insertLines(client, docId, lines);
    await repo.insertNewWords(client, wordTexts);
    const wordIds = await repo.findWordIds(client, wordTexts);

    const occurrences = tokens.map((token) => [
      docId,
      wordIds.get(token.word_text),
      token.token_order,
      token.line_num,
      token.sentence_num,
    ]);
    await repo.insertOccurrences(client, occurrences);

    const lastLine = lines[lines.length - 1];
    return {
      doc_id: docId,
      file_name: fileName,
      file_path: filePath,
      lines: lines.length,
      tokens: tokens.length,
      distinct_words: wordTexts.length,
      pages: lastLine.page_num,
      paragraphs: lastLine.paragraph_num,
    };
  }, injectedClient);
}

// Indexes the text, then keeps the file on disk. The file is written only
// after the index succeeded, so a rejected upload (e.g. a duplicate) never
// overwrites a file that is already kept. If writing fails, the index is undone.
async function uploadDocument({ fileName, content, metadata }) {
  const filePath = fileName ? storage.storedPathFor(fileName) : undefined;
  const summary = await loadDocument({ fileName, filePath, content, metadata }).catch((err) => {
    if (err.code === PG_ERRORS.UNIQUE_VIOLATION) throw new ConflictError('document already loaded (duplicate file_path)');
    // A value too long for its column, or a broken CHECK rule (e.g. the year).
    if (err.code === PG_ERRORS.STRING_TOO_LONG || err.code === PG_ERRORS.CHECK_VIOLATION) {
      throw new ValidationError(err.message);
    }
    throw err;
  });

  try {
    await storage.saveText(filePath, content);
  } catch (err) {
    await deleteDocument(summary.doc_id).catch(() => {});
    throw new Error(`could not save the file on the server: ${err.message}`);
  }

  logger.info(`Loaded "${fileName}" (doc_id ${summary.doc_id}): ${summary.lines} lines, ${summary.tokens} tokens`);
  return summary;
}

// True when the document existed and was deleted.
async function deleteDocument(docId, injectedClient = null) {
  return db.withTransaction((client) => repo.deleteDocumentById(client, docId), injectedClient);
}

// Deletes the document and its file on disk. Throws NotFoundError if there is none.
async function removeDocument(docId) {
  const document = await repo.findDocumentById(db, docId);
  if (!document || !(await deleteDocument(docId))) throw new NotFoundError('document not found');

  await storage.removeText(document.file_path).catch((err) => {
    logger.error('Removing the document file failed:', err.message);
  });
}

// The document's details and its whole text, read from the file on disk.
async function getDocumentText(docId) {
  const document = await repo.findDocumentById(db, docId);
  if (!document) throw new NotFoundError('document not found');

  const text = await storage.readText(document.file_path);
  if (text === null) {
    throw new NotFoundError(
      'the original file of this text is not kept on the server (load it again to see the full text)'
    );
  }
  return { document, text };
}

async function searchDocuments(filters) {
  return repo.searchDocuments(db, filters);
}

async function getSearchFacets() {
  return repo.fetchSearchFacets(db);
}

module.exports = {
  loadDocument,
  uploadDocument,
  deleteDocument,
  removeDocument,
  getDocumentText,
  searchDocuments,
  getSearchFacets,
};
