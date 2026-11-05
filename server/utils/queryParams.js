'use strict';

// Largest value of a Postgres INTEGER column. Every id and position the API
// accepts is bound to such a column; a larger value can never match a row and
// would make Postgres raise an error (a 500), so it is rejected as invalid.
const INT4_MAX = 2147483647;

// Accepts digits from a URL ("5") or a whole number from a JSON body (5).
function parseNonNegativeInt(value) {
  const parsed = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(parsed) || parsed < 0) return null;

  return parsed <= INT4_MAX ? parsed : null;
}

function parsePositiveInt(value) {
  const parsed = parseNonNegativeInt(value);

  return parsed !== null && parsed > 0 ? parsed : null;
}

module.exports = { parseNonNegativeInt, parsePositiveInt, INT4_MAX };
