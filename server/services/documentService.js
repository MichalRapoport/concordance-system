'use strict';

const { runLogged } = require('./transactionLogService');
const { tokenize, distinctWords } = require('#utils/textTokenizer');
const { ValidationError } = require('#utils/errors');
const { query } = require('#config/db');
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

async function loadDocument({ fileName, filePath, content, metadata, actor = null }, injectedClient = null) {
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

  const logEntry = {
    actor,
    action: 'document.upload',
    entityType: 'document',
    describe: (summary) => ({
      entityId: summary.doc_id,
      details: {
        file_name: summary.file_name,
        title: metadata.title ?? null,
        lines: summary.lines,
        tokens: summary.tokens,
      },
    }),
  };

  return runLogged(logEntry, async (client) => {
    const { id: documentId } = await repo.insertDocument(client, {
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
      file_path: filePath,
      lines: lines.length,
      tokens: tokens.length,
      distinct_words: distinctWordTexts.length,
      pages: lastLine.page_num,
      paragraphs: lastLine.paragraph_num,
    };
  }, injectedClient);
}

async function deleteDocument(docId, injectedClient = null, actor = null) {
  return runLogged(
    {
      actor,
      action: 'document.delete',
      entityType: 'document',
      describe: (deleted) => (deleted ? { entityId: docId, details: {} } : null),
    },
    (client) => repo.deleteDocumentById(client, docId),
    injectedClient
  );
}

// The document's id, name, stored path and title, or null when there is none.
async function findDocument(docId) {
  return repo.findDocumentById({ query }, docId);
}

module.exports = { loadDocument, deleteDocument, findDocument };
