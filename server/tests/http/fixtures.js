'use strict';

process.env.LOG_LEVEL ??= 'error';

const request = require('supertest');
const app = require('../../app');

const api = request(app);

// A unique tag per test file keeps file paths and group names from colliding.
// Tags never go into document text: words outlive their documents in the words table.
function uniqueTag(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

async function uploadDocument(tag, content, metadata = {}) {
  const res = await api
    .post('/api/documents')
    .send({ fileName: `${tag}.txt`, filePath: `/http-tests/${tag}.txt`, content, metadata });
  if (res.status !== 201) throw new Error(`fixture upload failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.document;
}

module.exports = { api, uniqueTag, uploadDocument };
