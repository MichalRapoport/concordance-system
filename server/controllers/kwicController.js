'use strict';

// Reads the request, calls kwicService, sends the answer.

const kwicService = require('../services/kwicService');
const { readKwicQuery } = require('../utils/helpers');
const { sendError } = require('../utils/http');

// GET /api/kwic?doc_id=1&token_order=57[&context=2]
// The line of that word with `context` lines before and after it.
async function getKwic(req, res) {
  try {
    const { docId, tokenOrder, context } = readKwicQuery(req.query);
    const kwic = await kwicService.getKwic({ docId, tokenOrder, context });
    return res.json({ ok: true, ...kwic });
  } catch (err) {
    return sendError(res, err, 'fetch the keyword in context');
  }
}

module.exports = { getKwic };
