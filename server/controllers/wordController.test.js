'use strict';

// Integration tests for word list & word index.
// Seeds one document inside a rolled-back transaction, calls the pure
// functions (fetchWords / fetchWordOccurrences) directly against that client.
const { getConnection, closePool } = require('#config/db');
const { loadDocument } = require('#controllers/documentController');
const { fetchWords, fetchWordOccurrences } = require('#controllers/wordController');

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

  try {
    const summary = await loadDocument(client, {
      fileName: `${tag}.txt`,
      filePath: `/corpus/${tag}.txt`,
      content: LYRIC,
      metadata: { title: 'Test Song', author: 'tester', genre: 'pop', publication_year: 2020 },
    });
    const docId = summary.doc_id;
    check(docId > 0, 'seed document loaded');

    // --- fetchWords corpus-wide ---
    const allWords = await fetchWords(client);
    check(Array.isArray(allWords), 'fetchWords returns an array');
    const wordTexts = allWords.map((w) => w.word_text);
    check(wordTexts.includes('hello'), 'corpus contains "hello"');
    check(wordTexts.includes('world'), 'corpus contains "world"');
    check(
      allWords.every((w) => w.frequency_count >= 1),
      'every word has frequency >= 1'
    );

    // --- fetchWords filtered by doc_id ---
    const docWords = await fetchWords(client, { docId });
    check(Array.isArray(docWords), 'fetchWords with docId returns array');
    const helloRow = docWords.find((w) => w.word_text === 'hello');
    check(helloRow?.frequency_count === 2, '"hello" appears 2 times in this doc');
    check(
      docWords.every((w) => typeof w.char_length === 'number'),
      'every word has char_length'
    );

    // --- fetchWordOccurrences ---
    const occurrences = await fetchWordOccurrences(client, { wordText: 'hello' });
    check(Array.isArray(occurrences), 'fetchWordOccurrences returns array');
    check(occurrences.length === 2, '"hello" has 2 occurrences');

    const occ = occurrences[0];
    check(typeof occ.page_num === 'number', 'occurrence has page_num (position type 1)');
    check(typeof occ.line_num === 'number', 'occurrence has line_num (position type 1)');
    check(typeof occ.paragraph_num === 'number', 'occurrence has paragraph_num (position type 2)');
    check(typeof occ.sentence_num === 'number', 'occurrence has sentence_num (position type 2)');
    check(typeof occ.token_order === 'number', 'occurrence has token_order');
    check(occ.doc_id === docId, 'occurrence references the seeded document');

    // --- fetchWordOccurrences filtered by doc_id ---
    const docOcc = await fetchWordOccurrences(client, { wordText: 'hello', docId });
    check(docOcc.length === 2, 'doc-filtered occurrences still finds 2');
    check(
      docOcc.every((o) => o.doc_id === docId),
      'all filtered occurrences belong to the requested doc'
    );

    // --- word not found returns empty array ---
    const notFound = await fetchWordOccurrences(client, { wordText: 'xyzzy_not_a_word' });
    check(notFound.length === 0, 'unknown word returns empty occurrences array');

    // --- ordering ---
    check(
      occurrences[0].token_order < occurrences[1].token_order,
      'occurrences are ordered by token_order'
    );

    // --- stanza fields present (lyrics) ---
    check('stanza_num' in occ, 'occurrence includes stanza_num field');
    check('line_in_stanza' in occ, 'occurrence includes line_in_stanza field');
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
