'use strict';

const { getConnection, closePool } = require('#config/db');
const { loadDocument } = require('#services/documentService');
const { NotFoundError } = require('#utils/errors');
const { findPosition, getBounds } = require('#services/positionService');
const { parsePositiveInt4, INT4_MAX } = require('#utils/queryParams');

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

async function expectNotFound(promise, field, messagePart, description) {
  try {
    await promise;
    check(false, `${description} (no error thrown)`);
  } catch (err) {
    check(
      err instanceof NotFoundError && err.field === field && err.message.includes(messagePart),
      `${description} → [${err.field}] ${err.message}`
    );
  }
}

const tag = `m6${Date.now().toString(36)}`;

// Page 1 holds lines 1-40, page 2 lines 41-44 (40 lines per page).
// Paragraph 1: two lines, two sentences, the second one wrapping.
// Paragraph 2: one line that starts a sentence which runs on into paragraph 3.
// Paragraph 3: 40 "row N word" lines and a punctuation-only line with no words.
const ROWS = Array.from({ length: 40 }, (_, i) => `row ${i + 1} word`);
const TEXT = [
  'The cat sat. The dog ran',
  'and the bird flew.',
  '',
  'still running',
  '',
  ...ROWS,
  '...',
].join('\n');

const words = (result) => result.tokens.map((t) => t.text).join(' ');

async function run() {
  const client = await getConnection();
  await client.query('BEGIN');

  try {
    const { doc_id: docId } = await loadDocument(
      {
        fileName: `${tag}.txt`,
        filePath: `/corpus/${tag}.txt`,
        content: TEXT,
        metadata: { title: 'Position Song', author: 'tester' },
      },
      client
    );
    const find = (params) => findPosition({ docId, ...params }, client);

    // Bounds
    const bounds = await getBounds(docId, client);
    check(bounds.title === 'Position Song', 'bounds carry the document title');
    check(
      JSON.stringify(bounds.pages) ===
        JSON.stringify([
          { page: 1, lines: 40 },
          { page: 2, lines: 4 },
        ]),
      'bounds count the lines on each page'
    );
    check(
      bounds.paragraphs.map((p) => `${p.paragraph}:${p.sentences}`).join(',') === '1:2,2:1,3:1',
      'bounds count the sentences in each paragraph'
    );
    check(bounds.total_words === 6 + 4 + 2 + 120, 'bounds count every word');

    // Page / line
    const line1 = await find({ mode: 'page', a: 1, b: 1 });
    check(words(line1) === 'the cat sat the dog ran', 'page 1 line 1 returns the whole line');
    check(line1.target === null, 'no word number means no target word');
    check(line1.unit.kind === 'line' && line1.unit.page === 1, 'unit describes the line');

    const the = await find({ mode: 'page', a: 1, b: 1, word: 4 });
    check(
      the.target.text === 'the' && the.target.token_order === 4,
      'page 1 line 1 word 4 is "the"'
    );
    check(
      the.target.paragraph === 1 && the.target.sentence === 2 && the.target.word_in_sentence === 1,
      'the same word is paragraph 1, sentence 2, word 1'
    );

    const page2 = await find({ mode: 'page', a: 2, b: 1, word: 2 });
    check(words(page2) === 'row 38 word', 'line numbers restart on page 2');
    check(page2.target.text === '38' && page2.target.line === 1, 'page 2 line 1 word 2 is "38"');

    // Paragraph / sentence
    const bird = await find({ mode: 'paragraph', a: 1, b: 2, word: 6 });
    check(
      words(bird) === 'the dog ran and the bird flew',
      'a sentence that wraps across lines is returned whole'
    );
    check(
      bird.target.text === 'bird' &&
        bird.target.page === 1 &&
        bird.target.line === 2 &&
        bird.target.word_in_line === 3,
      'paragraph 1 sentence 2 word 6 is "bird" at page 1, line 2, word 3'
    );

    const p2 = await find({ mode: 'paragraph', a: 2, b: 1 });
    check(words(p2) === 'still running', 'a sentence is cut at the paragraph break');
    const p3 = await find({ mode: 'paragraph', a: 3, b: 1, word: 1 });
    check(
      p3.target.text === 'row' && p3.target.word_in_sentence === 1 && p3.tokens.length === 120,
      'its continuation is sentence 1 of the next paragraph, numbered from word 1'
    );

    // Stepping by token order
    const ran = await find({ mode: 'page', tokenOrder: 6 });
    check(ran.target.text === 'ran' && ran.unit.line === 1, 'token 6 is the last word of line 1');
    const and = await find({ mode: 'page', tokenOrder: 7 });
    check(and.target.text === 'and' && and.unit.line === 2, 'token 7 steps onto line 2');
    const still = await find({ mode: 'paragraph', tokenOrder: 11 });
    check(
      still.target.text === 'still' && still.unit.paragraph === 2 && still.unit.sentence === 1,
      'stepping in paragraph mode returns the sentence of the token'
    );

    // Positions are computed inside one paragraph, but line_in_page still
    // counts from the top of the page and word_in_sentence from the paragraph start.
    const row38 = await find({ mode: 'page', tokenOrder: 124 });
    check(
      row38.target.text === 'row' && row38.target.page === 2 && row38.target.line === 1,
      'token 124 on a later page reports page 2, line 1'
    );
    check(
      row38.target.paragraph === 3 && row38.target.word_in_sentence === 112,
      'and its word number is counted from the start of its paragraph'
    );

    // Out of range
    await expectNotFound(find({ mode: 'page', a: 3, b: 1 }), 'page', 'has 2 pages', 'page 3');
    await expectNotFound(
      find({ mode: 'page', a: 2, b: 5 }),
      'line',
      'only 4 lines',
      'page 2 line 5'
    );
    await expectNotFound(
      find({ mode: 'page', a: 1, b: 1, word: 7 }),
      'word',
      'only 6 words',
      'page 1 line 1 word 7'
    );
    await expectNotFound(
      find({ mode: 'page', a: 2, b: 4, word: 1 }),
      'word',
      'has no words',
      'a word on a punctuation-only line'
    );
    await expectNotFound(
      find({ mode: 'paragraph', a: 4, b: 1 }),
      'paragraph',
      'has 3',
      'paragraph 4'
    );
    await expectNotFound(
      find({ mode: 'paragraph', a: 1, b: 3 }),
      'sentence',
      'only 2 sentences',
      'paragraph 1 sentence 3'
    );
    await expectNotFound(
      find({ mode: 'page', tokenOrder: 999 }),
      'word',
      'has 132 words',
      'token 999'
    );
    await expectNotFound(
      findPosition({ docId: 999999999, mode: 'page', a: 1, b: 1 }, client),
      'doc_id',
      'not found',
      'unknown document'
    );

    // Without a test client the service opens its own read-only snapshot.
    await expectNotFound(
      findPosition({ docId: 999999999, mode: 'page', a: 1, b: 1 }),
      'doc_id',
      'not found',
      'unknown document through a pooled snapshot connection'
    );

    check(
      parsePositiveInt4(String(INT4_MAX)) === INT4_MAX,
      'parsePositiveInt4 accepts INTEGER max'
    );
    check(
      [String(INT4_MAX + 1), '99999999999', '0', 'abc'].every((v) => parsePositiveInt4(v) === null),
      'parsePositiveInt4 rejects values beyond INTEGER and non-positive input'
    );

    const empty = await find({ mode: 'page', a: 2, b: 4 });
    check(empty.tokens.length === 0, 'a punctuation-only line can be shown, it is just empty');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }

  console.log(`\nposition controller: ${passed} passed, ${failed} failed`);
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
