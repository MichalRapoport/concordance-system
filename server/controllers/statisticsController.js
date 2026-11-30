'use strict';

const { parsePositiveInt, badRequest, sendError } = require('../utils/http');
const statisticsService = require('../services/statisticsService');

const DEFAULT_FREQUENCY_RESULTS = 25;
const MAX_FREQUENCY_RESULTS = 100;

// GET /api/statistics[?docId=1][&freqLimit=25]
async function getStatistics(req, res) {
  let docId;
  if (req.query.docId !== undefined) {
    docId = parsePositiveInt(req.query.docId);
    if (docId === null) return badRequest(res, 'document id must be a positive integer', 'docId');
  }

  let freqLimit = DEFAULT_FREQUENCY_RESULTS;
  if (req.query.freqLimit !== undefined) {
    freqLimit = parsePositiveInt(req.query.freqLimit);
    if (freqLimit === null || freqLimit > MAX_FREQUENCY_RESULTS) {
      return badRequest(res, `frequency results limit must be between 1 and ${MAX_FREQUENCY_RESULTS}`, 'freqLimit');
    }
  }

  try {
    const stats = await statisticsService.getStatistics({ docId, freqLimit });
    return res.json({ ok: true, ...(docId !== undefined && { docId }), ...stats });
  } catch (err) {
    return sendError(res, err, 'load statistics');
  }
}

module.exports = { getStatistics };
