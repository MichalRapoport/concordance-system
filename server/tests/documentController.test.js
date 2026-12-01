'use strict';

const { getConnection, closePool } = require('../config/db');
const { loadDocument } = require('../services/documentService');
const { ValidationError } = require('../utils/http');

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

const tag = `m2${Date.now().toString(36)}`;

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
    const summary = await loadDocument(
      {
        fileName: `${tag}.txt`,
        filePath: `/corpus/${tag}.txt`,
        content: LYRIC,
        metadata: { title: 'Test Song', author: 'tester', genre: 'pop', publication_year: 2020 },
      },
      client
    );

    check(summary.doc_id > 0, 'load returns a new doc_id');
    check(summary.lines === 4, `document has 4 content lines (got ${summary.lines})`);
    check(summary.tokens === 12, `document has 12 tokens (got ${summary.tokens})`);
    check(
      summary.distinct_words === 10,
      `document has 10 distinct words (got ${summary.distinct_words})`
    );
    check(
      summary.paragraphs === 2,
      `document has 2 paragraphs/stanzas (got ${summary.paragraphs})`
    );

    const docId = summary.doc_id;

    const docRow = await client.query('SELECT title, author, genre FROM documents WHERE id=$1', [
      docId,
    ]);
    check(docRow.rows[0].title === 'Test Song', 'document metadata persisted');

    const lineCount = await client.query(
      'SELECT count(*)::int n FROM document_lines WHERE doc_id=$1',
      [docId]
    );
    check(lineCount.rows[0].n === 4, 'document_lines has one row per content line');

    const occCount = await client.query('SELECT count(*)::int n FROM occurrences WHERE doc_id=$1', [
      docId,
    ]);
    check(occCount.rows[0].n === 12, 'occurrences has one row per token');

    const freq = await client.query(
      `SELECT count(*)::int AS frequency_count FROM occurrences occ
         JOIN words w ON w.id = occ.word_id
        WHERE occ.doc_id = $1 AND w.word_text = 'hello'`,
      [docId]
    );
    check(
      freq.rows[0] && freq.rows[0].frequency_count === 2,
      `word_frequencies view counts 'hello' = 2 (got ${freq.rows[0] && freq.rows[0].frequency_count})`
    );

    const orders = await client.query(
      `SELECT array_agg(token_order ORDER BY token_order) a FROM occurrences WHERE doc_id=$1`,
      [docId]
    );
    const expected = Array.from({ length: 12 }, (_, i) => i + 1);
    check(
      JSON.stringify(orders.rows[0].a) === JSON.stringify(expected),
      'token_order is contiguous 1..N'
    );

    const orphan = await client.query(
      `SELECT count(*)::int n FROM occurrences o
         LEFT JOIN document_lines dl ON dl.doc_id=o.doc_id AND dl.line_num=o.line_num
        WHERE o.doc_id=$1 AND dl.doc_id IS NULL`,
      [docId]
    );
    check(orphan.rows[0].n === 0, 'every occurrence references an existing document_line');

    const helloBefore = await client.query(`SELECT id FROM words WHERE word_text='hello'`);
    const summary2 = await loadDocument(
      {
        fileName: `${tag}-2.txt`,
        filePath: `/corpus/${tag}-2.txt`,
        content: 'hello brandnew',
        metadata: {},
      },
      client
    );
    const helloAfter = await client.query(`SELECT id FROM words WHERE word_text='hello'`);
    check(
      helloBefore.rows[0].id === helloAfter.rows[0].id,
      'existing words are reused across documents (dedupe)'
    );
    check(summary2.distinct_words === 2, 'second doc reports its own distinct-word count');

    let threw = null;
    try {
      await loadDocument(
        { fileName: 'x.txt', filePath: '/corpus/x.txt', content: '   ' },
        client
      );
    } catch (e) {
      threw = e;
    }
    check(threw instanceof ValidationError, 'empty content raises ValidationError');

    async function expectYearRejected(year, label) {
      let e = null;
      try {
        await loadDocument(
          {
            fileName: `y-${label}.txt`,
            filePath: `/corpus/y-${label}.txt`,
            content: 'hello world',
            metadata: { publication_year: year },
          },
          client
        );
      } catch (err) {
        e = err;
      }
      check(
        e instanceof ValidationError,
        `publication_year ${JSON.stringify(year)} raises ValidationError`
      );
    }
    await expectYearRejected('abcd', 'nonnumeric');
    await expectYearRejected(9999, 'outofrange');
    await expectYearRejected(new Date().getFullYear() + 1, 'future');
    await expectYearRejected(-1, 'negative');

    const summaryEmptyYear = await loadDocument(
      {
        fileName: `${tag}-yr0.txt`,
        filePath: `/corpus/${tag}-yr0.txt`,
        content: 'hello world',
        metadata: { publication_year: '' },
      },
      client
    );
    const yr0Row = await client.query('SELECT publication_year FROM documents WHERE id=$1', [
      summaryEmptyYear.doc_id,
    ]);
    check(
      yr0Row.rows[0].publication_year === null,
      'empty-string publication_year coerces to NULL'
    );

    const summaryYear = await loadDocument(
      {
        fileName: `${tag}-yr.txt`,
        filePath: `/corpus/${tag}-yr.txt`,
        content: 'hello world',
        metadata: { publication_year: '1999' },
      },
      client
    );
    const yrRow = await client.query('SELECT publication_year FROM documents WHERE id=$1', [
      summaryYear.doc_id,
    ]);
    check(
      yrRow.rows[0].publication_year === 1999,
      'numeric-string publication_year coerces to integer'
    );

    console.log(`\nRESULT: ${passed} passed, ${failed} failed`);
    if (failures.length) {
      console.log('\nFAILURES:');
      failures.forEach((f) => console.log('  -', f));
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

run()
  .then(() => closePool())
  .then(() => process.exit(failed ? 1 : 0))
  .catch(async (err) => {
    console.error('ERROR', err.message);
    await closePool();
    process.exit(1);
  });
