'use strict';

const { ValidationError } = require('#utils/errors');
const { LIMITS } = require('#utils/constants');
const { optionalPositiveInt } = require('#utils/validation');
const wordService = require('#services/wordService');

async function listWords(req, res) {
  const docId = optionalPositiveInt(req.query.doc_id, 'doc_id');
  const words = await wordService.listWords({ docId });
  res.json(docId === undefined ? { ok: true, words } : { ok: true, doc_id: docId, words });
}

async function getWordIndex(req, res) {
  const wordText = req.params.wordText.toLowerCase();
  if (!wordText || wordText.length > LIMITS.WORD_QUERY_MAX_LENGTH) {
    throw new ValidationError(`wordText must be between 1 and ${LIMITS.WORD_QUERY_MAX_LENGTH} characters`);
  }
  const docId = optionalPositiveInt(req.query.doc_id, 'doc_id');
  const occurrences = await wordService.getWordIndex({ wordText, docId });
  res.json({ ok: true, word: wordText, occurrences });
}

module.exports = { listWords, getWordIndex };
