'use strict';

const { logger } = require('#utils/logger');
const { ValidationError, NotFoundError, ConflictError } = require('#utils/errors');
const { PG_ERRORS } = require('#utils/constants');

// Network failures from the pg driver, plus Postgres SQLSTATE class 08
// (connection exception) and 57P0x (server shutting down / not accepting).
const CONNECTION_ERROR_CODES = new Set(['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', '57P01', '57P03']);

function isConnectionError(err) {
  return CONNECTION_ERROR_CODES.has(err.code) || (typeof err.code === 'string' && err.code.startsWith('08'));
}

function toHttpError(err) {
  if (err instanceof ValidationError) return { status: 400, message: err.message };
  if (err instanceof NotFoundError) return { status: 404, message: err.message };
  if (err instanceof ConflictError) return { status: 409, message: err.message };

  switch (err.code) {
    case PG_ERRORS.UNIQUE_VIOLATION:
      return { status: 409, message: 'a record with the same unique value already exists' };
    case PG_ERRORS.CHECK_VIOLATION:
    case PG_ERRORS.NOT_NULL_VIOLATION:
    case PG_ERRORS.STRING_TOO_LONG:
      return { status: 400, message: err.message };
    default:
      break;
  }
  if (isConnectionError(err)) return { status: 503, message: 'database unavailable' };

  // body-parser errors (malformed JSON, payload too large) carry their own 4xx status.
  if (err.expose && err.status >= 400 && err.status < 500) return { status: err.status, message: err.message };

  return null;
}

function notFoundHandler(req, res) {
  res.status(404).json({ ok: false, error: `no route for ${req.method} ${req.path}` });
}

// eslint-disable-next-line no-unused-vars -- Express recognises error handlers by their four parameters.
function errorHandler(err, req, res, next) {
  const httpError = toHttpError(err);
  if (httpError) {
    if (httpError.status >= 500) logger.error(`${req.method} ${req.originalUrl}:`, err.message);
    return res.status(httpError.status).json({ ok: false, error: httpError.message });
  }
  logger.error(`${req.method} ${req.originalUrl} failed:`, err.stack || err.message);
  return res.status(500).json({ ok: false, error: 'internal server error' });
}

module.exports = { errorHandler, notFoundHandler };
