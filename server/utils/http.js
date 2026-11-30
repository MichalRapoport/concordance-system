'use strict';

// Everything controllers need to read a request and answer an error:
// error classes, number parsing, PostgreSQL error codes and error responses.

const { logger } = require('./logger');

// Invalid input (answered with 400). `field` names the request parameter at fault.
class ValidationError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

// A valid request for something that does not exist (answered with 404).
class NotFoundError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'NotFoundError';
    this.field = field;
  }
}

// The request clashes with existing data, e.g. a duplicate name (answered with 409).
class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConflictError';
  }
}

// PostgreSQL error codes the services check for.
const PG_ERRORS = {
  UNIQUE_VIOLATION: '23505',
  NOT_NULL_VIOLATION: '23502',
  FOREIGN_KEY_VIOLATION: '23503',
  CHECK_VIOLATION: '23514',
  STRING_TOO_LONG: '22001',
  GENERATED_COLUMN: '428C9',
};

// Largest value of a PostgreSQL INTEGER column. A bigger id can never match a
// row and would make PostgreSQL fail, so it counts as invalid input.
const INT4_MAX = 2147483647;

// A whole number >= 0 from a URL ("5") or a JSON body (5), or null.
function parseNonNegativeInt(value) {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(number) || number < 0 || number > INT4_MAX) return null;
  return number;
}

// A whole number >= 1, or null.
function parsePositiveInt(value) {
  const number = parseNonNegativeInt(value);
  return number !== null && number > 0 ? number : null;
}

function badRequest(res, error, field) {
  return res.status(400).json({ ok: false, error, field });
}

// Answers a failed request: 400 for invalid input, 404 for something missing,
// 409 for a clash with existing data, otherwise 500 "failed to <what>" (the details go to the log, not the user).
function sendError(res, err, what) {
  if (err instanceof ValidationError) return badRequest(res, err.message, err.field);
  if (err instanceof NotFoundError) {
    return res.status(404).json({ ok: false, error: err.message, field: err.field });
  }
  if (err instanceof ConflictError) return res.status(409).json({ ok: false, error: err.message });
  logger.error(`${what} failed:`, err.message);
  return res.status(500).json({ ok: false, error: `failed to ${what}` });
}

module.exports = {
  ValidationError,
  NotFoundError,
  ConflictError,
  PG_ERRORS,
  INT4_MAX,
  parseNonNegativeInt,
  parsePositiveInt,
  badRequest,
  sendError,
};
