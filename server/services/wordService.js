'use strict';

const db = require('../config/db');
const repo = require('../repositories/wordRepository');

// Every distinct word with its length and frequency, in all texts or in `docId` only.
async function listWords(docId) {
  return repo.fetchWords(db, { docId });
}

// Every place `wordText` occurs, in all texts or in `docId` only.
async function getWordIndex(wordText, docId) {
  return repo.fetchWordOccurrences(db, { wordText, docId });
}

module.exports = { listWords, getWordIndex };
