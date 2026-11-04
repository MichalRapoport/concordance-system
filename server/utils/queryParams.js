'use strict';

// Largest value of a Postgres INTEGER column. Every id and position the API
// accepts is bound to such a column; a larger value can never match a row and
// would make Postgres raise an error (a 500), so it is rejected as invalid.
const INT4_MAX = 2147483647;

function parseNonNegativeInt(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);

  return parsed <= INT4_MAX ? parsed : null;
}

function parsePositiveInt(value) {
  const parsed = parseNonNegativeInt(value);

  return parsed !== null && parsed > 0 ? parsed : null;
}

// Deprecated alias, removed once its callers use parsePositiveInt.
const parsePositiveInt4 = parsePositiveInt;

module.exports = { parseNonNegativeInt, parsePositiveInt, parsePositiveInt4, INT4_MAX };
