'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { closePool } = require('#config/db');
const { api, uniqueTag, uploadDocument } = require('./fixtures');

const tag = uniqueTag('httpgrp');
let doc;
let groupId;

before(async () => {
  doc = await uploadDocument(tag, 'sunshine and rain');
});

after(async () => {
  if (groupId) await api.delete(`/api/groups/${groupId}`);
  await api.delete(`/api/documents/${doc.doc_id}`);
  await closePool();
});

test('POST /api/groups creates a group with a trimmed name', async () => {
  const res = await api.post('/api/groups').send({ group_name: `  g_${tag}  ` });
  assert.equal(res.status, 201);
  assert.equal(res.body.group.group_name, `g_${tag}`);
  groupId = res.body.group.id;
});

test('POST /api/groups rejects a duplicate name with 409', async () => {
  const res = await api.post('/api/groups').send({ group_name: `g_${tag}` });
  assert.equal(res.status, 409);
  assert.match(res.body.error, /already exists/);
});

test('POST /api/groups validates the name', async () => {
  for (const body of [{}, { group_name: '   ' }, { group_name: 42 }, { group_name: 'x'.repeat(256) }]) {
    assert.equal((await api.post('/api/groups').send(body)).status, 400, JSON.stringify(body));
  }
});

test('POST /api/groups/members adds a word sent with a numeric group_id', async () => {
  const res = await api.post('/api/groups/members').send({ group_id: groupId, word_text: '"Sunshine!"' });
  assert.equal(res.status, 201);
  assert.equal(res.body.word.word_text, 'sunshine');
});

test('POST /api/groups/members reports missing groups and words with 404', async () => {
  const missingGroup = await api.post('/api/groups/members').send({ group_id: 2147483647, word_text: 'rain' });
  assert.equal(missingGroup.status, 404);
  assert.match(missingGroup.body.error, /group/);
  const missingWord = await api.post('/api/groups/members').send({ group_id: groupId, word_text: 'zzqqxxnotaword' });
  assert.equal(missingWord.status, 404);
  assert.match(missingWord.body.error, /word/);
});

test('POST /api/groups/members validates input with 400', async () => {
  for (const body of [
    { word_text: 'rain' },
    { group_id: 1.5, word_text: 'rain' },
    { group_id: '7x', word_text: 'rain' },
    { group_id: groupId },
    { group_id: groupId, word_text: '!!!' },
  ]) {
    assert.equal((await api.post('/api/groups/members').send(body)).status, 400, JSON.stringify(body));
  }
});

test('GET /api/groups lists the group with its words', async () => {
  const res = await api.get('/api/groups');
  assert.equal(res.status, 200);
  const group = res.body.groups.find((g) => g.id === groupId);
  assert.deepEqual(group.words.map((w) => w.word_text), ['sunshine']);
});

test('DELETE /api/groups/members/:groupId/:wordId removes the word once', async () => {
  const group = (await api.get('/api/groups')).body.groups.find((g) => g.id === groupId);
  const path = `/api/groups/members/${groupId}/${group.words[0].word_id}`;
  assert.equal((await api.delete(path)).status, 200);
  assert.equal((await api.delete(path)).status, 404);
  assert.equal((await api.delete(`/api/groups/members/x/1`)).status, 400);
});

test('DELETE /api/groups/:id deletes the group once', async () => {
  assert.equal((await api.delete('/api/groups/abc')).status, 400);
  assert.equal((await api.delete(`/api/groups/${groupId}`)).status, 200);
  assert.equal((await api.delete(`/api/groups/${groupId}`)).status, 404);
  groupId = null;
});
