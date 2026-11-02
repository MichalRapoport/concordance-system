'use strict';

// Integration tests for the word list & word index endpoints.
// Loads one document inside a rolled-back transaction, then runs the
// controller functions directly against that same client/transaction.
const { getConnection, closePool } = require('#config/db');
const { loadDocument } = require('#controllers/documentController');
const { listWords, getWordIndex } = require('#controllers/wordController');

let passed = 0,
  failed = 0;
const failures = [];

function check(condition, description) {
  if (condition) {
    passed++;
    console.log('  PASS', description);
  } else {
    failed++;
    console.log('  FAIL', description);
    failures.push(description);
  }
}

// Minimal mock of Express req/res so we can call controllers directly.
function mockRes() {
  const res = { _status: 200, _body: null };
  res.status = (code) => { res._status = code; return res; };
  res.json = (body) => { res._body = body; return res; };
  return res;
}

const tag = `m3${Date.now().toString(36)}`;

const LYRIC = [
  'Hello world. Bright sun',
  'shines today!',
  '',
  'Hello again world',
  'the song ends.',
].join('\n');

async function run() {
  const client = await getConnection();
  await client.query('BEGIN');

  let docId;

  try {
    // Seed one document for all tests.
    const summary = await loadDocument(client, {
      fileName: `${tag}.txt`,
      filePath: `/corpus/${tag}.txt`,
      content: LYRIC,
      metadata: { title: 'Test Song', author: 'tester', genre: 'pop', publication_year: 2020 },
    });
    docId = summary.doc_id;
    check(docId > 0, 'seed document loaded');

    // --- listWords (corpus-wide) ---
    // listWords uses the pool (query), not the open client, so we temporarily
    // monkey-patch '#config/db'.query to use our in-transaction client.
    const db = require('#config/db');
    const originalQuery = db.query;
    db.query = (text, params) => client.query(text, params);

    let res = mockRes();
    await listWords({ query: {} }, res);
    check(res._status === 200, 'listWords returns 200');
    check(res._body?.ok === true, 'listWords ok:true');
    check(Array.isArray(res._body?.words), 'listWords returns words array');
    const wordTexts = res._body.words.map((w) => w.word_text);
    check(wordTexts.includes('hello'), 'corpus contains "hello"');
    check(wordTexts.includes('world'), 'corpus contains "world"');
    check(
      res._body.words.every((w) => w.frequency_count >= 1),
      'every word has frequency >= 1'
    );

    // --- listWords filtered by doc_id ---
    res = mockRes();
    await listWords({ query: { doc_id: String(docId) } }, res);
    check(res._status === 200, 'listWords with doc_id returns 200');
    check(res._body?.doc_id === docId, 'listWords echoes doc_id');
    const helloRow = res._body.words.find((w) => w.word_text === 'hello');
    check(helloRow?.frequency_count === 2, '"hello" appears 2 times in this doc');

    // --- listWords bad doc_id ---
    res = mockRes();
    await listWords({ query: { doc_id: 'abc' } }, res);
    check(res._status === 400, 'listWords rejects non-integer doc_id');

    // --- getWordIndex ---
    res = mockRes();
    await getWordIndex({ params: { wordText: 'hello' }, query: {} }, res);
    check(res._status === 200, 'getWordIndex returns 200 for "hello"');
    check(res._body?.ok === true, 'getWordIndex ok:true');
    check(res._body?.word === 'hello', 'getWordIndex echoes word');
    check(Array.isArray(res._body?.occurrences), 'getWordIndex returns occurrences array');
    check(res._body.occurrences.length === 2, '"hello" has 2 occurrences');

    const occ = res._body.occurrences[0];
    check(typeof occ.page_num === 'number', 'occurrence has page_num (position type 1)');
    check(typeof occ.line_num === 'number', 'occurrence has line_num (position type 1)');
    check(typeof occ.paragraph_num === 'number', 'occurrence has paragraph_num (position type 2)');
    check(typeof occ.sentence_num === 'number', 'occurrence has sentence_num (position type 2)');
    check(typeof occ.token_order === 'number', 'occurrence has token_order');

    // --- getWordIndex filtered by doc_id ---
    res = mockRes();
    await getWordIndex({ params: { wordText: 'hello' }, query: { doc_id: String(docId) } }, res);
    check(res._status === 200, 'getWordIndex with doc_id filter returns 200');
    check(res._body.occurrences.length === 2, 'doc-filtered index still finds 2 occurrences');
    check(
      res._body.occurrences.every((o) => o.doc_id === docId),
      'all occurrences belong to the requested doc'
    );

    // --- getWordIndex word not found ---
    res = mockRes();
    await getWordIndex({ params: { wordText: 'xyzzy_not_a_word' }, query: {} }, res);
    check(res._status === 404, 'getWordIndex returns 404 for unknown word');

    db.query = originalQuery;
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }

  console.log(`\nword controller: ${passed} passed, ${failed} failed`);
  if (failures.length) {
    console.log('Failures:', failures);
    process.exitCode = 1;
  }

  await closePool();
}

run().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
