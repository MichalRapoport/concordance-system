'use strict';

// Statistics for all texts or for one text: counts, averages, the most
// frequent words and how many words there are of each length.

const db = require('../config/db');
const repo = require('../repositories/statisticsRepository');
const { NotFoundError } = require('../utils/http');

// total / count rounded to 2 decimals, or 0 when there is nothing to divide by.
function average(total, count) {
  return count > 0 ? Number((total / count).toFixed(2)) : 0;
}

async function getStatistics({ docId, freqLimit = 25 } = {}) {
  // The three queries run one after another on one connection, in one transaction.
  return db.withTransaction(async (client) => {
    const counts = await repo.fetchCounts(client, docId);
    if (docId !== undefined && counts.documentCount === 0) throw new NotFoundError('document not found', 'docId');

    const topWords = await repo.fetchTopWords(client, { docId, limit: freqLimit });
    const lengthDistribution = await repo.fetchLengthDistribution(client, docId);

    const summary = {
      ...counts,
      avgWordLength: average(counts.totalChars, counts.totalWords),
      avgWordsPerSong: average(counts.totalWords, counts.documentCount),
      avgStanzaLength: average(counts.totalWords, counts.totalStanzas),
    };
    return { summary, topWords, lengthDistribution };
  });
}

module.exports = { getStatistics };
