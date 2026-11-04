'use strict';

const { ValidationError } = require('#utils/errors');
const { KWIC } = require('#utils/constants');
const { parseNonNegativeInt, requirePositiveInt } = require('#utils/validation');
const kwicService = require('#services/kwicService');

function readContext(raw) {
  if (raw === undefined) return KWIC.DEFAULT_CONTEXT;
  const context = parseNonNegativeInt(raw);
  if (context === null || context > KWIC.MAX_CONTEXT) {
    throw new ValidationError(`context must be an integer between 0 and ${KWIC.MAX_CONTEXT}`);
  }
  return context;
}

async function getKwic(req, res) {
  const docId = requirePositiveInt(req.query.doc_id, 'doc_id');
  const tokenOrder = requirePositiveInt(req.query.token_order, 'token_order');
  const context = readContext(req.query.context);
  const kwic = await kwicService.getKwic({ docId, tokenOrder, context });
  res.json({ ok: true, ...kwic });
}

module.exports = { getKwic };
