'use strict';

const { withTransaction } = require('#config/db');
const { NotFoundError } = require('#utils/errors');
const repo = require('#repositories/statisticsRepository');

async function getStatistics({ docId, freqLimit = 25 } = {}) {
  return withTransaction(async (client) => {
    const [summary, topWords, lengthDistribution] = await Promise.all([
      repo.fetchCorpusSummary(client, docId),
      repo.fetchTopWords(client, { docId, limit: freqLimit }),
      repo.fetchLengthDistribution(client, docId),
    ]);
    if (docId !== undefined && summary.document_count === 0) {
      throw new NotFoundError('document not found');
    }
    return { summary, top_words: topWords, length_distribution: lengthDistribution };
  });
}

module.exports = { getStatistics };
