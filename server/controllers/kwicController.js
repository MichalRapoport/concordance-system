'use strict';

const { ValidationError } = require('#utils/errors');
const { parseNonNegativeInt, parsePositiveInt } = require('#utils/queryParams');
const kwicService = require('#services/kwicService');
const { DEFAULT_CONTEXT } = require('#repositories/kwicRepository');

const MAX_CONTEXT = 10;

async function getKwic(req, res) {
  const docId = parsePositiveInt(req.query.doc_id);
  if (docId === null) throw new ValidationError('doc_id must be a positive integer');
  const tokenOrder = parsePositiveInt(req.query.token_order);
  if (tokenOrder === null) throw new ValidationError('token_order must be a positive integer');

  const context =
    req.query.context === undefined ? DEFAULT_CONTEXT : parseNonNegativeInt(req.query.context);
  if (context === null || context > MAX_CONTEXT) {
    throw new ValidationError(`context must be an integer between 0 and ${MAX_CONTEXT}`);
  }

  const kwic = await kwicService.getKwic({ docId, tokenOrder, context });
  res.json({ ok: true, ...kwic });
}

module.exports = { getKwic };
