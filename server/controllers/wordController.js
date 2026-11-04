'use strict';

const { ValidationError } = require('#utils/errors');
const { LIMITS, PAGINATION } = require('#utils/constants');
const { optionalPage, optionalPositiveInt, optionalString } = require('#utils/validation');
const wordService = require('#services/wordService');

function readPrefix(raw) {
  const prefix = optionalString(raw, 'prefix');
  if (prefix === null) return undefined;
  if (prefix.length > LIMITS.WORD_QUERY_MAX_LENGTH) {
    throw new ValidationError(`prefix must be at most ${LIMITS.WORD_QUERY_MAX_LENGTH} characters`);
  }
  return prefix.toLowerCase();
}

// GET /api/words?doc_id=&prefix=&limit=&offset=
// -> { words, total, offset, limit? }; without limit every matching word is returned.
async function listWords(req, res) {
  const docId = optionalPositiveInt(req.query.doc_id, 'doc_id');
  const prefix = readPrefix(req.query.prefix);
  const { limit, offset } = optionalPage(req.query, PAGINATION.MAX_LIMIT);
  const { words, total } = await wordService.listWords({ docId, prefix, limit, offset });
  res.json({
    ok: true,
    ...(docId !== undefined && { doc_id: docId }),
    words,
    total,
    offset,
    ...(limit !== undefined && { limit }),
  });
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
