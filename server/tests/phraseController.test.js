'use strict';

const { getConnection, closePool } = require('../config/db');
const { loadDocument } = require('../services/documentService');
const { searchPhrase, parsePhrase } = require('../services/phraseService');
const { NotFoundError, ValidationError } = require('../utils/http');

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

async function rejects(promise, ErrorType) {
  try {
    await promise;
    return false;
  } catch (err) {
    return err instanceof ErrorType;
  }
}

const tag = `m8${Date.now().toString(36)}`;

// token_order:  i1 will2 always3 love4 you5 / you6 love7 me8 and9 i10 love11 you12 too13
//               (blank line: new paragraph) love14 you15 love16 you17
const LYRIC = [
  'I will always love you',
  'You love me and I love you too.',
  '',
  'Love you, love you!',
].join('\n');

const starts = (result) => result.matches.map((m) => m.start_token).join(',');

async function run() {
  const client = await getConnection();
  await client.query('BEGIN');

  try {
    check(
      parsePhrase('  LOVE,  You! ').join(' ') === 'love you',
      'parsePhrase normalizes like the tokenizer'
    );
    check(parsePhrase('-- ... --').length === 0, 'parsePhrase drops punctuation-only parts');

    const { doc_id: docId } = await loadDocument(
      {
        fileName: `${tag}.txt`,
        filePath: `/corpus/${tag}.txt`,
        content: LYRIC,
        metadata: { title: 'Phrase Song', author: 'tester' },
      },
      client
    );
    check(docId > 0, 'loadDocument returns a positive doc_id');

    const search = (text, extra = {}) =>
      searchPhrase({ text, docId, limit: 25, offset: 0, ...extra }, client);

    const loveYou = await search('love you');
    check(loveYou.total === 4, '"love you" occurs 4 times');
    check(starts(loveYou) === '4,11,14,16', 'matches are in text order with their start token');
    check(
      loveYou.matches.every((m) => m.end_token === m.start_token + 1),
      'end_token = start + 1'
    );
    check(loveYou.phrase === 'love you', 'response echoes the normalized phrase');
    check(loveYou.doc_id === docId, 'response says which text was searched');
    check(
      loveYou.documents.length === 1 && loveYou.documents[0].matches === 4,
      'per-text counts add up to the total'
    );

    const [first, , third] = loveYou.matches;
    check(first.page === 1 && first.line === 1, 'first match is on page 1, line 1');
    check(
      first.paragraph === 1 && first.sentence === 1,
      'first match is in paragraph 1, sentence 1'
    );
    check(
      third.paragraph === 2 && third.sentence === 1,
      'sentences are counted within their paragraph (as in /api/position)'
    );
    check(third.title === 'Phrase Song', 'a match carries its text title');

    const tokens = first.tokens.map((t) => t.text).join(' ');
    check(
      tokens === 'i will always love you you love me and i love',
      'context is 6 words each side'
    );
    check(
      first.tokens.some((t) => t.line_num === 2),
      'context tokens carry their line, to mark line breaks'
    );

    const shouted = await search('LOVE, You!');
    check(shouted.total === 4, 'case and punctuation in the query are ignored');

    const youLove = await search('you love');
    check(starts(youLove) === '6,15', 'order matters: "you love" is a different phrase');

    const acrossLines = await search('love you you love');
    check(starts(acrossLines) === '4', 'a phrase can run across a line break');

    const repeated = await search('love you love you');
    check(starts(repeated) === '14', 'a phrase may repeat a word');

    const reversed = await search('you always');
    check(reversed.total === 0 && reversed.matches.length === 0, 'words out of order do not match');
    check(reversed.unknown_words.length === 0, 'no unknown words when all words exist');

    const missing = await search(`love ${tag}zzz`);
    check(missing.total === 0, 'a word that is in no text gives no matches');
    check(missing.unknown_words.join() === `${tag}zzz`, 'the unknown word is reported');

    const page = await search('love you', { limit: 2, offset: 2 });
    check(page.total === 4, 'total ignores paging');
    check(starts(page) === '14,16', 'limit/offset return the right page');

    const pastEnd = await search('love you', { offset: 10 });
    check(pastEnd.total === 4 && pastEnd.matches.length === 0, 'offset past the end is empty');

    check(await rejects(search('love'), ValidationError), 'a single word is rejected');
    check(await rejects(search('!! ??'), ValidationError), 'punctuation only is rejected');
    check(
      await rejects(search(Array(21).fill('love').join(' ')), ValidationError),
      'more than 20 words is rejected'
    );
    check(
      await rejects(search('love you', { docId: 2147483647 }), NotFoundError),
      'an unknown doc_id is reported as not found'
    );
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }

  console.log(`\nphrase controller: ${passed} passed, ${failed} failed`);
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
