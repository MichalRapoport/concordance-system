'use strict';

const { query } = require('#config/db');
const repo = require('#repositories/wordRepository');

const pool = { query };

async function listWords({ docId } = {}) {
  return repo.fetchWords(pool, { docId });
}

async function getWordIndex({ wordText, docId } = {}) {
  return repo.fetchWordOccurrences(pool, { wordText, docId });
}

module.exports = { listWords, getWordIndex };
