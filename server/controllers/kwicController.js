'use strict';

const { logger } = require('#utils/logger');
const { parseNonNegativeInt, parsePositiveInt } = require('#utils/queryParams');
const kwicService = require('#services/kwicService');
const { DEFAULT_CONTEXT } = require('#repositories/kwicRepository');

const MAX_CONTEXT = 10;

async function getKwic(req, res) {
  const docId = parsePositiveInt(req.query.doc_id);
  const tokenOrder = parsePositiveInt(req.query.token_order);

  if (docId === null) {
    return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
  }
  if (tokenOrder === null) {
    return res.status(400).json({ ok: false, error: 'token_order must be a positive integer' });
  }

  const context =
    req.query.context === undefined ? DEFAULT_CONTEXT : parseNonNegativeInt(req.query.context);
  if (context === null || context > MAX_CONTEXT) {
    return res
      .status(400)
      .json({ ok: false, error: `context must be an integer between 0 and ${MAX_CONTEXT}` });
  }

  try {
    const kwic = await kwicService.getKwic({ docId, tokenOrder, context });
    if (!kwic) {
      return res.status(404).json({ ok: false, error: 'occurrence not found' });
    }
    return res.json({ ok: true, ...kwic });
  } catch (err) {
    logger.error('getKwic failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch keyword in context' });
  }
}

module.exports = { getKwic };
