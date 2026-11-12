'use strict';

const { optionalPositiveInt } = require('#utils/validation');
const { ValidationError, NotFoundError } = require('#utils/errors');
const { logger } = require('#utils/logger');
const statisticsService = require('#services/statisticsService');

const TOP_WORDS_LIMIT = 100;

async function getStatistics(req, res) {
  try {
    const docId = optionalPositiveInt(req.query.docId, 'docId');
    let freqLimit = 25;
    if (req.query.freqLimit !== undefined) {
      freqLimit = optionalPositiveInt(req.query.freqLimit, 'freqLimit');
      if (freqLimit > TOP_WORDS_LIMIT) {
        return res.status(400).json({ ok: false, error: `freqLimit must be at most ${TOP_WORDS_LIMIT}` });
      }
    }
    const stats = await statisticsService.getStatistics({ docId, freqLimit });
    return res.json({ ok: true, ...(docId !== undefined && { docId }), ...stats });
  } catch (err) {
    if (err instanceof ValidationError) return res.status(400).json({ ok: false, error: err.message });
    if (err instanceof NotFoundError) return res.status(404).json({ ok: false, error: err.message });
    logger.error('getStatistics failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to load statistics' });
  }
}

module.exports = { getStatistics };
