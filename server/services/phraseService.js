'use strict';

const db = require('../config/db');
const { NotFoundError, ValidationError } = require('../utils/http');
const { normalizeWord } = require('../utils/textTokenizer');
const repo = require('../repositories/phraseRepository');

const MIN_WORDS = 2;
const MAX_WORDS = 20;
// Words shown on each side of a match in the result list.
const CONTEXT_WORDS = 6;

// Splits what the user typed into words exactly as a loaded text is split,
// so "Love, YOU!" looks for the stored words "love" and "you".
function parsePhrase(text) {
  return text
    .split(/\s+/)
    .map(normalizeWord)
    .filter((word) => word !== '');
}

// Finds the phrase in every text, or in `docId` only. Returns how many
// matches each text has, and one page of matches with the words around them.
async function searchPhrase({ text, docId = null, limit, offset }, client = db) {
  const words = parsePhrase(text);
  if (words.length < MIN_WORDS) {
    throw new ValidationError(`a phrase needs at least ${MIN_WORDS} words`, 'q');
  }
  if (words.length > MAX_WORDS) {
    throw new ValidationError(`a phrase can have at most ${MAX_WORDS} words`, 'q');
  }

  const found = await repo.searchPhrase(client, { words, docId, limit, offset, context: CONTEXT_WORDS });
  if (!found.doc_found) throw new NotFoundError('document not found', 'doc_id');

  return {
    phrase: words.join(' '),
    doc_id: docId,
    total: found.documents.reduce((sum, doc) => sum + doc.matches, 0),
    offset,
    documents: found.documents,
    matches: found.matches,
    unknown_words: found.unknown_words,
  };
}

module.exports = { searchPhrase, parsePhrase };
