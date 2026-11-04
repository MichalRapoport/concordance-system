'use strict';

const { logger } = require('#utils/logger');
const { NotFoundError } = require('#utils/errors');
const { parsePositiveInt4 } = require('#utils/queryParams');
const positionService = require('#services/positionService');

const MODES = {
  page: ['page', 'line'],
  paragraph: ['paragraph', 'sentence'],
};

function badRequest(res, error, field) {
  return res.status(400).json({ ok: false, error, field });
}

function sendError(res, err, what) {
  if (err instanceof NotFoundError) {
    return res.status(404).json({ ok: false, error: err.message, field: err.field });
  }
  logger.error(`${what} failed:`, err.message);
  return res.status(500).json({ ok: false, error: `failed to ${what}` });
}

// GET /api/position?doc_id=1&mode=page&page=2&line=5[&word=3]
// GET /api/position?doc_id=1&mode=paragraph&paragraph=3&sentence=2[&word=4]
// GET /api/position?doc_id=1&mode=page&token_order=87   (step to a known word)
async function getPosition(req, res) {
  const docId = parsePositiveInt4(req.query.doc_id);
  if (docId === null) return badRequest(res, 'doc_id must be a positive integer', 'doc_id');

  const mode = req.query.mode ?? 'page';
  if (!Object.hasOwn(MODES, mode)) {
    return badRequest(res, 'mode must be "page" or "paragraph"', 'mode');
  }

  let tokenOrder = null;
  let a = null;
  let b = null;
  let word = null;

  if (req.query.token_order !== undefined) {
    tokenOrder = parsePositiveInt4(req.query.token_order);
    if (tokenOrder === null) {
      return badRequest(res, 'token_order must be a positive integer', 'word');
    }
  } else {
    const [aName, bName] = MODES[mode];
    a = parsePositiveInt4(req.query[aName]);
    if (a === null) return badRequest(res, `${aName} must be a positive integer`, aName);
    b = parsePositiveInt4(req.query[bName]);
    if (b === null) return badRequest(res, `${bName} must be a positive integer`, bName);

    if (req.query.word !== undefined && req.query.word !== '') {
      word = parsePositiveInt4(req.query.word);
      if (word === null) return badRequest(res, 'word must be a positive integer', 'word');
    }
  }

  try {
    const result = await positionService.findPosition({ docId, mode, a, b, word, tokenOrder });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return sendError(res, err, 'find position');
  }
}

// GET /api/position/bounds?doc_id=1
async function getPositionBounds(req, res) {
  const docId = parsePositiveInt4(req.query.doc_id);
  if (docId === null) return badRequest(res, 'doc_id must be a positive integer', 'doc_id');

  try {
    const bounds = await positionService.getBounds(docId);
    return res.json({ ok: true, ...bounds });
  } catch (err) {
    return sendError(res, err, 'load position bounds');
  }
}

module.exports = { getPosition, getPositionBounds };
