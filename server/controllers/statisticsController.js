'use strict';

const { optionalPositiveInt } = require('#utils/validation');
const { ValidationError, NotFoundError } = require('#utils/errors');
const { logger } = require('#utils/logger');
const statisticsService = require('#services/statisticsService');

const FREQ_LIMIT_MAX = 100;

async function getStatistics(req, res) {
  try {
    const docId = optionalPositiveInt(req.query.doc_id, 'doc_id');
    let freqLimit = 25;
    if (req.query.freq_limit !== undefined) {
      freqLimit = optionalPositiveInt(req.query.freq_limit, 'freq_limit');
      if (freqLimit > FREQ_LIMIT_MAX) {
        return res.status(400).json({ ok: false, error: `freq_limit must be at most ${FREQ_LIMIT_MAX}` });
      }
    }
    const stats = await statisticsService.getStatistics({ docId, freqLimit });
    return res.json({ ok: true, ...(docId !== undefined && { doc_id: docId }), ...stats });
  } catch (err) {
    if (err instanceof ValidationError) return res.status(400).json({ ok: false, error: err.message });
    if (err instanceof NotFoundError) return res.status(404).json({ ok: false, error: err.message });
    logger.error('getStatistics failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to load statistics' });
  }
}

module.exports = { getStatistics };
