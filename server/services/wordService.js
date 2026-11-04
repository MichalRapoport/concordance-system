'use strict';

const db = require('#config/db');
const repo = require('#repositories/wordRepository');

// One page of the word list plus the total matching count, fetched in parallel.
async function listWords({ docId, prefix, limit, offset } = {}) {
  const [words, total] = await Promise.all([
    repo.fetchWords(db, { docId, prefix, limit, offset }),
    repo.countWords(db, { docId, prefix }),
  ]);
  return { words, total };
}

async function getWordIndex({ wordText, docId } = {}) {
  return repo.fetchWordOccurrences(db, { wordText, docId });
}

module.exports = { listWords, getWordIndex };
