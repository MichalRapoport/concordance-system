'use strict';

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { closePool } = require('#config/db');
const { api, uniqueTag, uploadDocument } = require('./fixtures');

const tag = uniqueTag('httpdoc');
const created = [];

after(async () => {
  for (const id of created) await api.delete(`/api/documents/${id}`);
  await closePool();
});

test('POST /api/documents loads a document and returns its summary', async () => {
  const doc = await uploadDocument(tag, 'First line here\nSecond line', { title: `T ${tag}`, publication_year: 1500 });
  created.push(doc.doc_id);
  assert.ok(doc.doc_id > 0);
  assert.equal(doc.lines, 2);
  assert.equal(doc.tokens, 5);
});

test('POST /api/documents rejects a duplicate file path with 409', async () => {
  const res = await api
    .post('/api/documents')
    .send({ fileName: `${tag}.txt`, filePath: `/http-tests/${tag}.txt`, content: 'again' });
  assert.equal(res.status, 409);
  assert.equal(res.body.ok, false);
});

test('POST /api/documents validates input with 400', async () => {
  const cases = [
    {},
    { fileName: 'a.txt', content: '   ' },
    { fileName: 'b.txt', content: 'x', metadata: { publication_year: 'soon' } },
    { fileName: 'c.txt', content: 'x', metadata: { publication_year: 99999 } },
  ];
  for (const body of cases) {
    const res = await api.post('/api/documents').send(body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.body.ok, false);
    assert.equal(typeof res.body.error, 'string');
  }
});

test('GET /api/documents/search finds the document by word and filters', async () => {
  const res = await api.get('/api/documents/search').query({ word: 'Second', title: tag });
  assert.equal(res.status, 200);
  assert.equal(res.body.documents.length, 1);
  assert.equal(res.body.documents[0].match_count, 1);
});

test('GET /api/documents/search supports limit/offset', async () => {
  const res = await api.get('/api/documents/search').query({ limit: 1 });
  assert.equal(res.status, 200);
  assert.ok(res.body.documents.length <= 1);
  assert.equal((await api.get('/api/documents/search').query({ limit: 0 })).status, 400);
});

test('GET /api/documents/search rejects bad filters with 400', async () => {
  for (const query of [{ yearFrom: 'x' }, { yearFrom: 2000, yearTo: 1999 }, { word: 'two words' }]) {
    const res = await api.get('/api/documents/search').query(query);
    assert.equal(res.status, 400, JSON.stringify(query));
  }
});

test('GET /api/documents/facets returns facet lists', async () => {
  const res = await api.get('/api/documents/facets');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.facets.genres));
  assert.ok('years' in res.body.facets);
});

test('DELETE /api/documents/:id validates the id and reports missing documents', async () => {
  for (const id of ['abc', '0', '1e3', '-4']) {
    assert.equal((await api.delete(`/api/documents/${id}`)).status, 400, id);
  }
  assert.equal((await api.delete('/api/documents/2147483647')).status, 404);
});

test('DELETE /api/documents/:id removes the document', async () => {
  const doc = await uploadDocument(`${tag}del`, 'to be removed');
  assert.equal((await api.delete(`/api/documents/${doc.doc_id}`)).status, 200);
  assert.equal((await api.delete(`/api/documents/${doc.doc_id}`)).status, 404);
});
