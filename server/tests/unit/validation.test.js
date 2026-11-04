'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ValidationError } = require('#utils/errors');
const {
  parseNonNegativeInt,
  parsePositiveInt,
  requirePositiveInt,
  optionalPositiveInt,
  requireString,
  optionalString,
  optionalInteger,
} = require('#utils/validation');

test('parsePositiveInt accepts decimal strings and safe integers', () => {
  assert.equal(parsePositiveInt('5'), 5);
  assert.equal(parsePositiveInt(7), 7);
});

test('parsePositiveInt rejects everything else', () => {
  for (const value of ['0', '', '5abc', '1e3', '0x5', '-1', ' 5', undefined, null, 0, -3, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(parsePositiveInt(value), null, String(value));
  }
});

test('parseNonNegativeInt accepts zero but not an empty string', () => {
  assert.equal(parseNonNegativeInt('0'), 0);
  assert.equal(parseNonNegativeInt(0), 0);
  assert.equal(parseNonNegativeInt(''), null);
});

test('requirePositiveInt names the field in its error', () => {
  assert.equal(requirePositiveInt('3', 'id'), 3);
  assert.throws(() => requirePositiveInt('x', 'group_id'), (err) => err instanceof ValidationError && /group_id/.test(err.message));
});

test('optionalPositiveInt passes undefined through and validates the rest', () => {
  assert.equal(optionalPositiveInt(undefined, 'doc_id'), undefined);
  assert.equal(optionalPositiveInt('4', 'doc_id'), 4);
  assert.throws(() => optionalPositiveInt('', 'doc_id'), ValidationError);
});

test('requireString trims and enforces presence and length', () => {
  assert.equal(requireString('  hi  ', 'name', 5), 'hi');
  for (const value of [undefined, 42, '   ', 'toolong']) {
    assert.throws(() => requireString(value, 'name', 5), ValidationError, String(value));
  }
});

test('optionalString returns null for absent or blank values and rejects arrays', () => {
  assert.equal(optionalString(undefined, 'title'), null);
  assert.equal(optionalString('  ', 'title'), null);
  assert.equal(optionalString(' x ', 'title'), 'x');
  assert.throws(() => optionalString(['a', 'b'], 'title'), ValidationError);
});

test('optionalInteger parses integers from strings or numbers', () => {
  assert.equal(optionalInteger(undefined, 'yearFrom'), null);
  assert.equal(optionalInteger('1999', 'yearFrom'), 1999);
  assert.equal(optionalInteger(2001, 'yearFrom'), 2001);
  assert.throws(() => optionalInteger('19.5', 'yearFrom'), ValidationError);
});
