'use strict';

const { ValidationError } = require('#utils/errors');
const { parsePositiveInt } = require('#utils/queryParams');
const wordService = require('#services/wordService');

const MAX_WORD_LENGTH = 200;

function readOptionalDocId(query) {
  if (query.doc_id === undefined) return undefined;
  const docId = parsePositiveInt(query.doc_id);
  if (docId === null) throw new ValidationError('doc_id must be a positive integer');
  return docId;
}

async function listWords(req, res) {
  const docId = readOptionalDocId(req.query);
  const words = await wordService.listWords({ docId });
  res.json(docId === undefined ? { ok: true, words } : { ok: true, doc_id: docId, words });
}

async function getWordIndex(req, res) {
  const wordText = req.params.wordText.toLowerCase();
  if (!wordText || wordText.length > MAX_WORD_LENGTH) {
    throw new ValidationError(`wordText must be between 1 and ${MAX_WORD_LENGTH} characters`);
  }
  const docId = readOptionalDocId(req.query);
  const occurrences = await wordService.getWordIndex({ wordText, docId });
  res.json({ ok: true, word: wordText, occurrences });
}

module.exports = { listWords, getWordIndex };
