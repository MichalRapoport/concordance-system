'use strict';

const db = require('#config/db');
const { NotFoundError } = require('#utils/errors');
const repo = require('#repositories/statisticsRepository');

async function getStatistics({ docId, freqLimit = 25 } = {}) {
  const [summary, topWords, lengthDistribution] = await Promise.all([
    repo.fetchCorpusSummary(db, docId),
    repo.fetchTopWords(db, { docId, limit: freqLimit }),
    repo.fetchLengthDistribution(db, docId),
  ]);
  if (docId !== undefined && summary.document_count === 0) {
    throw new NotFoundError('document not found');
  }
  return { summary, top_words: topWords, length_distribution: lengthDistribution };
}

module.exports = { getStatistics };
