'use strict';

// Pure unit tests for the tokenizer — no DB required.
const { tokenize, normalizeWord, distinctWords } = require('../utils/textTokenizer');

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
function eq(actual, expected, description) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  check(
    ok,
    ok
      ? description
      : `${description} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`
  );
}

// --- normalizeWord ---------------------------------------------------------
eq(normalizeWord('Hello,'), 'hello', 'normalizeWord strips trailing punctuation + lowercases');
eq(normalizeWord('"World"'), 'world', 'normalizeWord strips surrounding quotes');
eq(normalizeWord("don't"), "don't", 'normalizeWord keeps internal apostrophe');
eq(normalizeWord('well-known'), 'well-known', 'normalizeWord keeps internal hyphen');
eq(normalizeWord('...'), '', 'normalizeWord returns empty for punctuation-only token');
eq(normalizeWord('CAFÉ!'), 'café', 'normalizeWord handles unicode letters');

// --- a known two-stanza fixture -------------------------------------------
// Stanza 1: 2 lines, 2 sentences. Stanza 2: 2 lines.
const lyric = [
  'Hello world. Bright sun', // line 1
  'shines today!', // line 2
  '', // blank -> new stanza
  'Second stanza here', // line 3
  'ends the song.', // line 4
].join('\n');

const { lines, tokens } = tokenize(lyric);

// Lines: 4 content lines (blank not emitted)
eq(lines.length, 4, 'emits one row per content line (blank line skipped)');
eq(
  lines.map((l) => l.line_num),
  [1, 2, 3, 4],
  'line_num is sequential over content lines'
);
eq(
  lines.map((l) => l.page_num),
  [1, 1, 1, 1],
  'page_num is 1 for the first 40 lines'
);
eq(
  lines.map((l) => l.paragraph_num),
  [1, 1, 2, 2],
  'paragraph_num increments after a blank line'
);
eq(
  lines.map((l) => l.stanza_num),
  [1, 1, 2, 2],
  'stanza_num tracks paragraphs for lyrics'
);
eq(
  lines.map((l) => l.line_in_stanza),
  [1, 2, 1, 2],
  'line_in_stanza resets each stanza'
);

// Tokens: Hello world Bright sun shines today Second stanza here ends the song = 12
eq(tokens.length, 12, 'emits one token per normalized word');
eq(
  tokens.map((t) => t.word_text),
  [
    'hello',
    'world',
    'bright',
    'sun',
    'shines',
    'today',
    'second',
    'stanza',
    'here',
    'ends',
    'the',
    'song',
  ],
  'word_text is normalized + in document order'
);
eq(
  tokens.map((t) => t.token_order),
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  'token_order is a 1-based running index'
);
eq(
  tokens.map((t) => t.line_num),
  [1, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4],
  'token line_num matches its source line'
);

// sentence_num: "Hello world." = s1 ; "Bright sun shines today!" = s2 ;
// "Second stanza here ends the song." = s3
eq(
  tokens.map((t) => t.sentence_num),
  [1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3],
  'sentence_num advances on . ? ! across lines'
);

// stem_text == word_text (no stemming)
check(
  tokens.every((t) => t.stem_text === t.word_text),
  'stem_text equals word_text (no real stemming)'
);

// --- dedupe helper ---------------------------------------------------------
eq(
  distinctWords(tokens).sort(),
  [
    'bright',
    'ends',
    'hello',
    'here',
    'second',
    'shines',
    'song',
    'stanza',
    'sun',
    'the',
    'today',
    'world',
  ].sort(),
  'distinctWords returns the unique lexicon'
);

// --- edge cases ------------------------------------------------------------
eq(tokenize('').lines.length, 0, 'empty input -> no lines');
eq(tokenize('').tokens.length, 0, 'empty input -> no tokens');
eq(tokenize('\n\n\n').lines.length, 0, 'only-blank input -> no lines');
eq(tokenize('!!! ??? ...').tokens.length, 0, 'punctuation-only line -> no tokens');
check(
  tokenize('one').lines[0].page_num === 1 && tokenize('one').tokens[0].token_order === 1,
  'single-word doc tokenizes to one line/one token'
);

// page math: line 40 -> page 1, line 41 -> page 2
const many = Array.from({ length: 41 }, (_, i) => `word${i + 1}`).join('\n');
const manyLines = tokenize(many).lines;
check(manyLines[39].page_num === 1, 'line 40 is page 1');
check(manyLines[40].page_num === 2, 'line 41 is page 2');

console.log(`\nRESULT: ${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log('\nFAILURES:');
  failures.forEach((f) => console.log('  -', f));
}
process.exit(failed ? 1 : 0);
