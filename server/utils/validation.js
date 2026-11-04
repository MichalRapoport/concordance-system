'use strict';

const { ValidationError } = require('#utils/errors');

// ---- Parsers: return the value or null, never throw ------------------------

// Accepts a decimal string (query/route params) or an integer (JSON body).
function parseNonNegativeInt(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parsePositiveInt(value) {
  const parsed = parseNonNegativeInt(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

// ---- Validators: return the clean value or throw ValidationError -----------

function requirePositiveInt(value, name) {
  const parsed = parsePositiveInt(value);
  if (parsed === null) throw new ValidationError(`${name} must be a positive integer`);
  return parsed;
}

function optionalPositiveInt(value, name) {
  return value === undefined ? undefined : requirePositiveInt(value, name);
}

// Trimmed non-empty string of at most maxLength characters.
function requireString(value, name, maxLength) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed === '' || trimmed.length > maxLength) {
    throw new ValidationError(`${name} is required (at most ${maxLength} characters)`);
  }
  return trimmed;
}

// Trimmed string, or null when absent or blank. Rejects repeated query params (arrays).
function optionalString(value, name) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new ValidationError(`${name} must be a single value`);
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function optionalInteger(value, name) {
  const raw = typeof value === 'number' ? String(value) : optionalString(value, name);
  if (raw === null) return null;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed)) throw new ValidationError(`${name} must be an integer`);
  return parsed;
}

// Optional limit/offset query params. limit stays undefined when absent (no limit)
// and is capped at maxLimit; offset defaults to 0.
function optionalPage(query, maxLimit) {
  let limit;
  if (query.limit !== undefined) {
    limit = parsePositiveInt(query.limit);
    if (limit === null || limit > maxLimit) {
      throw new ValidationError(`limit must be an integer between 1 and ${maxLimit}`);
    }
  }
  let offset = 0;
  if (query.offset !== undefined) {
    offset = parseNonNegativeInt(query.offset);
    if (offset === null) throw new ValidationError('offset must be a non-negative integer');
  }
  return { limit, offset };
}

module.exports = {
  optionalPage,
  parseNonNegativeInt,
  parsePositiveInt,
  requirePositiveInt,
  optionalPositiveInt,
  requireString,
  optionalString,
  optionalInteger,
};
