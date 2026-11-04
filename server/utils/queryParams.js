'use strict';

function parseNonNegativeInt(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);

  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parsePositiveInt(value) {
  const parsed = parseNonNegativeInt(value);

  return parsed !== null && parsed > 0 ? parsed : null;
}

// Largest value of a Postgres INTEGER column. Ids and positions above it can
// never match a row, and binding them makes Postgres raise an error (a 500),
// so reject them as invalid input instead.
const INT4_MAX = 2147483647;

function parsePositiveInt4(value) {
  const parsed = parsePositiveInt(value);

  return parsed !== null && parsed <= INT4_MAX ? parsed : null;
}

module.exports = { parseNonNegativeInt, parsePositiveInt, parsePositiveInt4, INT4_MAX };
