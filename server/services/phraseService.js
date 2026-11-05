'use strict';

const { withTransaction } = require('#config/db');
const { NotFoundError, ValidationError } = require('#utils/errors');
const { normalizeWord } = require('#utils/textTokenizer');
const repo = require('#repositories/phraseRepository');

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

// Finds the phrase in every text, or in `docId` only. Returns the per-text
// match counts and one page of matches. Both queries run in one read-only
// snapshot, so the page always agrees with the counts even while a text is
// being loaded or deleted.
async function searchPhrase({ text, docId = null, limit, offset }, injected) {
  const words = parsePhrase(text);
  if (words.length < MIN_WORDS) {
    throw new ValidationError(`a phrase needs at least ${MIN_WORDS} words`);
  }
  if (words.length > MAX_WORDS) {
    throw new ValidationError(`a phrase can have at most ${MAX_WORDS} words`);
  }

  return withTransaction(
    async (client) => {
      if (docId !== null && !(await repo.documentExists(client, docId))) {
        throw new NotFoundError('document not found', 'doc_id');
      }

      const documents = await repo.fetchMatchCounts(client, { words, docId });
      const total = documents.reduce((sum, doc) => sum + doc.matches, 0);

      const matches =
        offset < total
          ? await repo.fetchMatchPage(client, {
              words,
              docId,
              limit,
              offset,
              context: CONTEXT_WORDS,
            })
          : [];
      const unknownWords = total === 0 ? await repo.fetchUnknownWords(client, words) : [];

      return {
        phrase: words.join(' '),
        words,
        total,
        limit,
        offset,
        documents,
        matches,
        unknown_words: unknownWords,
      };
    },
    injected,
    { isolation: 'REPEATABLE READ', readOnly: true }
  );
}

module.exports = { searchPhrase, parsePhrase, MIN_WORDS, MAX_WORDS };
