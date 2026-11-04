'use strict';

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const { closePool } = require('#config/db');
const { api } = require('./fixtures');
const { asyncHandler } = require('#middleware/asyncHandler');
const { errorHandler } = require('#middleware/errorHandler');
const { ValidationError, NotFoundError, ConflictError } = require('#utils/errors');

after(closePool);

// A throwaway app whose routes throw each kind of error, to pin the status mapping.
function appThrowing(err) {
  const app = express();
  app.get('/boom', asyncHandler(async () => { throw err; }));
  app.use(errorHandler);
  return request(app);
}

const withCode = (code, message = 'pg error') => Object.assign(new Error(message), { code });

test('errorHandler maps errors to HTTP statuses with a uniform body', async () => {
  const cases = [
    [new ValidationError('bad input'), 400, 'bad input'],
    [new NotFoundError('missing'), 404, 'missing'],
    [new ConflictError('taken'), 409, 'taken'],
    [withCode('23505'), 409],
    [withCode('23514', 'violates check'), 400, 'violates check'],
    [withCode('ECONNREFUSED'), 503, 'database unavailable'],
    [withCode('08006'), 503, 'database unavailable'],
    [new Error('secret internals'), 500, 'internal server error'],
  ];
  for (const [err, status, message] of cases) {
    const res = await appThrowing(err).get('/boom');
    assert.equal(res.status, status, err.message);
    assert.equal(res.body.ok, false);
    if (message) assert.equal(res.body.error, message);
  }
});

test('malformed JSON bodies get a JSON 400, not an HTML page', async () => {
  const res = await api.post('/api/groups').set('Content-Type', 'application/json').send('{"group_name":');
  assert.equal(res.status, 400);
  assert.equal(res.body.ok, false);
});

test('unknown API routes get a JSON 404', async () => {
  const res = await api.get('/api/nope');
  assert.equal(res.status, 404);
  assert.equal(res.body.ok, false);
});

test('health endpoints report ok', async () => {
  assert.equal((await api.get('/api/health')).body.ok, true);
  const db = await api.get('/api/db-health');
  assert.equal(db.status, 200);
  assert.equal(typeof db.body.documents, 'number');
});

test('CORS allows only the configured origins', async () => {
  const allowed = await api.get('/api/health').set('Origin', 'http://localhost:5173');
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
  const other = await api.get('/api/health').set('Origin', 'http://evil.example');
  assert.equal(other.headers['access-control-allow-origin'], undefined);
});
