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

test('GET /api/words pages with limit/offset and reports the total', async () => {
  const first = await api.get('/api/words').query({ doc_id: doc.doc_id, limit: 2 });
  assert.equal(first.status, 200);
  assert.deepEqual(first.body.words.map((w) => w.word_text), ['alpha', 'beta']);
  assert.equal(first.body.total, 3);
  assert.equal(first.body.limit, 2);

  const second = await api.get('/api/words').query({ doc_id: doc.doc_id, limit: 2, offset: 2 });
  assert.deepEqual(second.body.words.map((w) => w.word_text), ['gamma']);
  assert.equal(second.body.total, 3);
});

test('GET /api/words filters by prefix, case-insensitively and literally', async () => {
  const res = await api.get('/api/words').query({ doc_id: doc.doc_id, prefix: 'AL' });
  assert.deepEqual(res.body.words.map((w) => w.word_text), ['alpha']);
  assert.equal(res.body.total, 1);
  const corpus = await api.get('/api/words').query({ prefix: 'gam', limit: 5 });
  assert.ok(corpus.body.words.every((w) => w.word_text.startsWith('gam')));
  const wildcard = await api.get('/api/words').query({ doc_id: doc.doc_id, prefix: '%' });
  assert.equal(wildcard.body.total, 0, '% is matched literally, not as a wildcard');
});

test('GET /api/words validates paging parameters', async () => {
  for (const query of [{ limit: 0 }, { limit: 501 }, { limit: 'x' }, { offset: -1 }]) {
    assert.equal((await api.get('/api/words').query(query)).status, 400, JSON.stringify(query));
  }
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
