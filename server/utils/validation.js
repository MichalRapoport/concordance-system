'use strict';

const { ValidationError } = require('#utils/errors');

function optionalPositiveInt(value, field) {
  if (value === undefined) return undefined;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new ValidationError(`${field} must be a positive integer`, field);
  }
  return num;
}

module.exports = { optionalPositiveInt };
