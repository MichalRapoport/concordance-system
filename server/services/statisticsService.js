'use strict';

const db = require('#config/db');
const repo = require('#repositories/statisticsRepository');

async function getStatistics({ docId, freqLimit = 25 } = {}) {
  const [summary, topWords, lengthDistribution] = await Promise.all([
    repo.fetchCorpusSummary(db, docId),
    repo.fetchTopWords(db, { docId, limit: freqLimit }),
    repo.fetchLengthDistribution(db, docId),
  ]);
  return { summary, top_words: topWords, length_distribution: lengthDistribution };
}

module.exports = { getStatistics };
