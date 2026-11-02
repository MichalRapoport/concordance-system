'use strict';

// Integration test for the document loader against a live Postgres.
// Runs inside a single transaction that is always rolled back, so it leaves
// no rows behind (mirrors db/schema.test.js).
const { getConnection, closePool } = require('#config/db');
const { loadDocument } = require('#controllers/documentController');
const { ValidationError } = require('#utils/errors');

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
    const summary = await loadDocument(client, {
      fileName: `${tag}.txt`,
      filePath: `/corpus/${tag}.txt`,
      content: LYRIC,
      metadata: { title: 'Test Song', author: 'tester', genre: 'pop', publication_year: 2020 },
    });

    check(summary.doc_id > 0, 'load returns a new doc_id');
    check(summary.lines === 4, `document has 4 content lines (got ${summary.lines})`);
    check(summary.tokens === 12, `document has 12 tokens (got ${summary.tokens})`);
    // distinct: hello world bright sun shines today again the song ends = 10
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

    // "hello" appears twice -> word_frequencies view should report 2.
    const freq = await client.query(
      `SELECT frequency_count FROM word_frequencies WHERE word_text='hello'`
    );
    check(
      freq.rows[0] && freq.rows[0].frequency_count === 2,
      `word_frequencies view counts 'hello' = 2 (got ${freq.rows[0] && freq.rows[0].frequency_count})`
    );

    // token_order is contiguous 1..N within the document.
    const orders = await client.query(
      `SELECT array_agg(token_order ORDER BY token_order) a FROM occurrences WHERE doc_id=$1`,
      [docId]
    );
    const expected = Array.from({ length: 12 }, (_, i) => i + 1);
    check(
      JSON.stringify(orders.rows[0].a) === JSON.stringify(expected),
      'token_order is contiguous 1..N'
    );

    // occurrences join their document_lines (FK satisfied for every row).
    const orphan = await client.query(
      `SELECT count(*)::int n FROM occurrences o
         LEFT JOIN document_lines dl ON dl.doc_id=o.doc_id AND dl.line_num=o.line_num
        WHERE o.doc_id=$1 AND dl.doc_id IS NULL`,
      [docId]
    );
    check(orphan.rows[0].n === 0, 'every occurrence references an existing document_line');

    // Word dedupe is global: loading a second doc reuses existing word ids.
    const helloBefore = await client.query(`SELECT id FROM words WHERE word_text='hello'`);
    const summary2 = await loadDocument(client, {
      fileName: `${tag}-2.txt`,
      filePath: `/corpus/${tag}-2.txt`,
      content: 'hello brandnew',
      metadata: {},
    });
    const helloAfter = await client.query(`SELECT id FROM words WHERE word_text='hello'`);
    check(
      helloBefore.rows[0].id === helloAfter.rows[0].id,
      'existing words are reused across documents (dedupe)'
    );
    check(summary2.distinct_words === 2, 'second doc reports its own distinct-word count');

    // Validation: empty content rejected.
    let threw = null;
    try {
      await loadDocument(client, { fileName: 'x.txt', filePath: '/corpus/x.txt', content: '   ' });
    } catch (e) {
      threw = e;
    }
    check(threw instanceof ValidationError, 'empty content raises ValidationError');

    // Validation: bad publication_year is a client input error (-> 400), so it
    // must raise ValidationError rather than hit the DB and surface as a 500.
    async function expectYearRejected(year, label) {
      let e = null;
      try {
        await loadDocument(client, {
          fileName: `y-${label}.txt`,
          filePath: `/corpus/y-${label}.txt`,
          content: 'hello world',
          metadata: { publication_year: year },
        });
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
    await expectYearRejected(1859, 'tooold');

    // Empty-string year is treated as "absent" and coerces to NULL (not a 500).
    const summaryEmptyYear = await loadDocument(client, {
      fileName: `${tag}-yr0.txt`,
      filePath: `/corpus/${tag}-yr0.txt`,
      content: 'hello world',
      metadata: { publication_year: '' },
    });
    const yr0Row = await client.query('SELECT publication_year FROM documents WHERE id=$1', [
      summaryEmptyYear.doc_id,
    ]);
    check(
      yr0Row.rows[0].publication_year === null,
      'empty-string publication_year coerces to NULL'
    );

    // A valid year still loads, and numeric strings coerce to integers.
    const summaryYear = await loadDocument(client, {
      fileName: `${tag}-yr.txt`,
      filePath: `/corpus/${tag}-yr.txt`,
      content: 'hello world',
      metadata: { publication_year: '1999' },
    });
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
