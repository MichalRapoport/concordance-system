'use strict';

// Reads the request, calls positionService, sends the answer.

const positionService = require('../services/positionService');
const { readId, readPositionQuery } = require('../utils/helpers');
const { sendError } = require('../utils/http');

// GET /api/position?doc_id=1&mode=page&page=2&line=5[&word=3]
// GET /api/position?doc_id=1&mode=paragraph&paragraph=3&sentence=2[&word=4]
// GET /api/position?doc_id=1&mode=page&token_order=87
async function getPosition(req, res) {
  try {
    const result = await positionService.findPosition(readPositionQuery(req.query));
    return res.json({ ok: true, ...result });
  } catch (err) {
    return sendError(res, err, 'find the position');
  }
}

// GET /api/position/bounds?doc_id=1
async function getPositionBounds(req, res) {
  try {
    const bounds = await positionService.getBounds(readId(req.query, 'doc_id'));
    return res.json({ ok: true, ...bounds });
  } catch (err) {
    return sendError(res, err, 'load the position limits');
  }
}

module.exports = { getPosition, getPositionBounds };
