'use strict';

const { optionalPositiveInt } = require('#utils/validation');
const { ValidationError } = require('#utils/errors');
const statisticsService = require('#services/statisticsService');

const FREQ_LIMIT_MAX = 100;

async function getStatistics(req, res) {
  const docId = optionalPositiveInt(req.query.doc_id, 'doc_id');
  let freqLimit = 25;
  if (req.query.freq_limit !== undefined) {
    freqLimit = optionalPositiveInt(req.query.freq_limit, 'freq_limit');
    if (freqLimit > FREQ_LIMIT_MAX) {
      throw new ValidationError(`freq_limit must be at most ${FREQ_LIMIT_MAX}`);
    }
  }
  const stats = await statisticsService.getStatistics({ docId, freqLimit });
  res.json({ ok: true, ...(docId !== undefined && { doc_id: docId }), ...stats });
}

module.exports = { getStatistics };
