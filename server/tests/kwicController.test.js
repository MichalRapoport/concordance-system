'use strict';

const { getConnection, closePool } = require('../config/db');
const { loadDocument } = require('../services/documentService');
const { fetchWordOccurrences } = require('../repositories/wordRepository');
const { getKwic } = require('../services/kwicService');
const fetchKwic = (client, args) => getKwic(args, client).catch((err) => (err.name === 'NotFoundError' ? null : Promise.reject(err)));
const { parseNonNegativeInt, parsePositiveInt } = require('../utils/http');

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

const tag = `m4${Date.now().toString(36)}`;

const LYRIC = [
  'one alpha here',
  'two beta here',
  'three gamma here',
  'four delta here',
  'five epsilon here',
  'six zeta here',
].join('\n');

const lineText = (line) => line.tokens.map((t) => t.text).join(' ');

async function run() {
  const client = await getConnection();
  await client.query('BEGIN');

  try {
    const summary = await loadDocument(
      {
        fileName: `${tag}.txt`,
        filePath: `/corpus/${tag}.txt`,
        content: LYRIC,
        metadata: { title: 'KWIC Song', author: 'tester' },
      },
      client
    );
    const docId = summary.doc_id;
    check(docId > 0, 'loadDocument returns a positive doc_id');

    const [gamma] = await fetchWordOccurrences(client, { wordText: 'gamma', docId });
    check(gamma !== undefined, 'seeded word "gamma" has an occurrence');

    const kwic = await fetchKwic(client, { docId, tokenOrder: gamma.token_order });
    check(kwic !== null, 'fetchKwic returns a result for an existing occurrence');
    check(kwic.line_num === gamma.line_num, 'target line matches the occurrence');
    check(kwic.token_order === gamma.token_order, 'result echoes the requested token_order');
    check(kwic.lines.length === 5, 'default context returns 5 lines (2 + 1 + 2)');
    check(
      kwic.lines.map((l) => l.line_num).join(',') ===
        [-2, -1, 0, 1, 2].map((d) => gamma.line_num + d).join(','),
      'lines are ordered and centred on the target line'
    );
    check(
      lineText(kwic.lines[2]) === 'three gamma here',
      'target line is rebuilt from its tokens in order'
    );

    const targets = kwic.lines.flatMap((l) => l.tokens).filter((t) => t.is_target);
    check(targets.length === 1, 'exactly one token is marked as the target');
    check(targets[0].text === 'gamma', 'the marked token is the keyword');

    const [alpha] = await fetchWordOccurrences(client, { wordText: 'alpha', docId });
    const atStart = await fetchKwic(client, { docId, tokenOrder: alpha.token_order });
    check(atStart.lines.length === 3, 'window is clipped at document start');
    check(lineText(atStart.lines[0]) === 'one alpha here', 'first line is the document start');

    const narrow = await fetchKwic(client, { docId, tokenOrder: gamma.token_order, context: 0 });
    check(narrow.lines.length === 1, 'context 0 returns only the target line');

    const wide = await fetchKwic(client, { docId, tokenOrder: gamma.token_order, context: 10 });
    check(wide.lines.length === 6, 'large context is clipped to the whole document');

    const missing = await fetchKwic(client, { docId, tokenOrder: 999999 });
    check(missing === null, 'unknown token_order returns null');

    check(parsePositiveInt('5') === 5, 'parsePositiveInt accepts plain digits');
    check(
      ['0', '', '5abc', '1e3', '0x5', '-1', undefined].every((v) => parsePositiveInt(v) === null),
      'parsePositiveInt rejects zero, empty and non-decimal input'
    );
    check(parsePositiveInt(5) === 5, 'parsePositiveInt accepts a JSON number');
    check(
      [1.5, -1, 0, [5], null, true].every((v) => parsePositiveInt(v) === null),
      'parsePositiveInt rejects non-integer, non-positive and non-number JSON values'
    );
    check(parseNonNegativeInt('0') === 0, 'parseNonNegativeInt accepts zero');
    check(parseNonNegativeInt('') === null, 'parseNonNegativeInt rejects an empty string');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }

  console.log(`\nkwic controller: ${passed} passed, ${failed} failed`);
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
