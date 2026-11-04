'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { closePool } = require('#config/db');
const { api, uniqueTag, uploadDocument } = require('./fixtures');

const tag = uniqueTag('httpkwic');
let doc;

before(async () => {
  doc = await uploadDocument(tag, 'one\ntwo\nthree\nfour\nfive');
});

after(async () => {
  await api.delete(`/api/documents/${doc.doc_id}`);
  await closePool();
});

test('GET /api/kwic returns the default two lines of context around a token', async () => {
  const res = await api.get('/api/kwic').query({ doc_id: doc.doc_id, token_order: 3 });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.line_num, 3);
  assert.deepEqual(res.body.lines.map((l) => l.line_num), [1, 2, 3, 4, 5]);
});

test('GET /api/kwic honours the context parameter', async () => {
  const res = await api.get('/api/kwic').query({ doc_id: doc.doc_id, token_order: 3, context: 0 });
  assert.deepEqual(res.body.lines.map((l) => l.line_num), [3]);
});

test('GET /api/kwic validates parameters with 400', async () => {
  for (const query of [{}, { doc_id: doc.doc_id }, { doc_id: doc.doc_id, token_order: 1, context: 11 }]) {
    assert.equal((await api.get('/api/kwic').query(query)).status, 400, JSON.stringify(query));
  }
});

test('GET /api/kwic returns 404 for an unknown token', async () => {
  assert.equal((await api.get('/api/kwic').query({ doc_id: doc.doc_id, token_order: 999 })).status, 404);
});
