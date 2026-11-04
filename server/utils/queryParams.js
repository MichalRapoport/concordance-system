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

module.exports = { parseNonNegativeInt, parsePositiveInt };
