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

module.exports = {
  parseNonNegativeInt,
  parsePositiveInt,
  requirePositiveInt,
  optionalPositiveInt,
  requireString,
  optionalString,
  optionalInteger,
};
