'use strict';

const { logger } = require('#utils/logger');
const { NotFoundError, ValidationError } = require('#utils/errors');

// `field` names the request parameter at fault, so the client can point at it.
function badRequest(res, error, field) {
  return res.status(400).json({ ok: false, error, field });
}

// Answers a failed request: 400 for invalid input, 404 for something that
// does not exist, otherwise 500 "failed to <what>" (the details are logged).
function sendError(res, err, what) {
  if (err instanceof ValidationError) return badRequest(res, err.message, err.field);
  if (err instanceof NotFoundError) {
    return res.status(404).json({ ok: false, error: err.message, field: err.field });
  }
  logger.error(`${what} failed:`, err.message);
  return res.status(500).json({ ok: false, error: `failed to ${what}` });
}

module.exports = { badRequest, sendError };
