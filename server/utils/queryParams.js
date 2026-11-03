'use strict';

// Strict query-string integer parsing: only plain decimal digits are accepted,
// so '5abc', '1e3', '0x5' and '' are all rejected (returns null).
function parseNonNegativeInt(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);

  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parsePositiveInt(value) {
  const parsed = parseNonNegativeInt(value);

  return parsed !== null && parsed > 0 ? parsed : null;
}

module.exports = { parseNonNegativeInt, parsePositiveInt };
