'use strict';

const { withTransaction } = require('../config/db');
const { NotFoundError } = require('../utils/http');
const repo = require('../repositories/statisticsRepository');

async function getStatistics({ docId, freqLimit = 25 } = {}) {
  return withTransaction(async (client) => {
    // One client runs one query at a time, so these are awaited in turn
    // (pg deprecates overlapping queries on a client).
    const summary = await repo.fetchCorpusSummary(client, docId);
    const topWords = await repo.fetchTopWords(client, { docId, limit: freqLimit });
    const lengthDistribution = await repo.fetchLengthDistribution(client, docId);
    if (docId !== undefined && summary.documentCount === 0) {
      throw new NotFoundError('document not found');
    }
    return { summary, topWords, lengthDistribution };
  });
}

module.exports = { getStatistics };
