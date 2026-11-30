'use strict';

const db = require('../config/db');
const repo = require('../repositories/wordRepository');

async function listWords({ docId } = {}) {
  return repo.fetchWords(db, { docId });
}

async function getWordIndex({ wordText, docId } = {}) {
  return repo.fetchWordOccurrences(db, { wordText, docId });
}

module.exports = { listWords, getWordIndex };
