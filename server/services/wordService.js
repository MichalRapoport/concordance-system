'use strict';

const { getConnection } = require('#config/db');
const repo = require('#repositories/wordRepository');

async function listWords({ docId } = {}) {
  const client = await getConnection();
  try {
    return await repo.fetchWords(client, { docId });
  } finally {
    client.release();
  }
}

async function getWordIndex({ wordText, docId } = {}) {
  const client = await getConnection();
  try {
    return await repo.fetchWordOccurrences(client, { wordText, docId });
  } finally {
    client.release();
  }
}

module.exports = { listWords, getWordIndex };
