'use strict';

// Reads the request, calls statisticsService, sends the answer.

const statisticsService = require('../services/statisticsService');
const { readStatisticsQuery } = require('../utils/helpers');
const { sendError } = require('../utils/http');

// GET /api/statistics[?docId=1][&freqLimit=25]
async function getStatistics(req, res) {
  try {
    const { docId, freqLimit } = readStatisticsQuery(req.query);
    const stats = await statisticsService.getStatistics({ docId, freqLimit });
    return res.json({ ok: true, ...(docId !== undefined && { docId }), ...stats });
  } catch (err) {
    return sendError(res, err, 'load the statistics');
  }
}

module.exports = { getStatistics };
