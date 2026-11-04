'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { closePool } = require('#config/db');
const { api, uniqueTag, uploadDocument } = require('./fixtures');

const tag = uniqueTag('httpword');
let doc;

before(async () => {
  doc = await uploadDocument(tag, 'alpha beta alpha\ngamma');
});

after(async () => {
  await api.delete(`/api/documents/${doc.doc_id}`);
  await closePool();
});

test('GET /api/words?doc_id lists the words of one document with counts', async () => {
  const res = await api.get('/api/words').query({ doc_id: doc.doc_id });
  assert.equal(res.status, 200);
  assert.equal(res.body.doc_id, doc.doc_id);
  const alpha = res.body.words.find((w) => w.word_text === 'alpha');
  assert.equal(alpha.frequency_count, 2);
});

test('GET /api/words lists the whole corpus', async () => {
  const res = await api.get('/api/words');
  assert.equal(res.status, 200);
  assert.ok(res.body.words.some((w) => w.word_text === 'gamma'));
});

test('GET /api/words rejects an invalid doc_id', async () => {
  assert.equal((await api.get('/api/words').query({ doc_id: 'x' })).status, 400);
});

test('GET /api/words/:word/index returns occurrences, case-insensitively', async () => {
  const res = await api.get('/api/words/ALPHA/index').query({ doc_id: doc.doc_id });
  assert.equal(res.status, 200);
  assert.equal(res.body.word, 'alpha');
  assert.equal(res.body.occurrences.length, 2);
});

test('GET /api/words/:word/index rejects an over-long word', async () => {
  assert.equal((await api.get(`/api/words/${'a'.repeat(201)}/index`)).status, 400);
});
