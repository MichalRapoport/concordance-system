'use strict';

// Pure tokenizer for M2: given the raw text of a .txt song-lyric document it
// returns the positional structure the loader writes into document_lines and
// occurrences. No DB access, no side effects.
//
// line=\n, page=every 40 content lines, paragraph/stanza=blank-line block,
// sentence=running counter advanced on . ? !, token_order=running 1-based
// index, word_text=lowercased + outer punctuation stripped, stem_text=word_text.
// Blank lines only advance the paragraph/stanza counters; they emit no row.

const LINES_PER_PAGE = 40;

// Strip leading/trailing non-alphanumeric characters, then lowercase.
// Returns '' when nothing meaningful remains.
function normalizeWord(raw) {
  const trimmed = raw
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N}]+$/u, '');
  return trimmed.toLowerCase();
}

function isBlank(line) {
  return line.trim() === '';
}

// Count sentence terminators; consecutive ones ("?!", "...") count as one.
function countSentenceEnds(text) {
  const matches = text.match(/[.?!]+/g);
  return matches ? matches.length : 0;
}

function tokenize(rawText) {
  if (typeof rawText !== 'string') {
    throw new TypeError('tokenize expects the document text as a string');
  }

  const rawLines = rawText.split(/\r\n|\r|\n/);

  const lines = [];
  const tokens = [];

  let lineNum = 0;
  let tokenOrder = 0;
  let sentenceNum = 1;

  let paragraphNum = 0;
  let stanzaNum = 0;
  let lineInStanza = 0;
  let startNewParagraph = true;

  for (const rawLine of rawLines) {
    if (isBlank(rawLine)) {
      startNewParagraph = true;
      continue;
    }

    lineNum += 1;
    if (startNewParagraph) {
      paragraphNum += 1;
      stanzaNum += 1;
      lineInStanza = 1;
      startNewParagraph = false;
    } else {
      lineInStanza += 1;
    }

    const pageNum = Math.floor((lineNum - 1) / LINES_PER_PAGE) + 1;

    lines.push({
      line_num: lineNum,
      page_num: pageNum,
      paragraph_num: paragraphNum,
      stanza_num: stanzaNum,
      line_in_stanza: lineInStanza,
    });

    // A terminator advances the counter for subsequent words, so the word that
    // carries the terminator still belongs to the sentence it closes.
    const parts = rawLine.split(/(\s+)/);
    for (const part of parts) {
      if (part === '' || /^\s+$/.test(part)) continue;
      const word = normalizeWord(part);
      if (word.length > 0) {
        tokenOrder += 1;
        tokens.push({
          token_order: tokenOrder,
          line_num: lineNum,
          sentence_num: sentenceNum,
          word_text: word,
          stem_text: word,
        });
      }
      sentenceNum += countSentenceEnds(part);
    }
  }

  return { lines, tokens };
}

// Distinct normalized words in a token list (used by the loader's dedupe).
function distinctWords(tokens) {
  return [...new Set(tokens.map((token) => token.word_text))];
}

module.exports = { tokenize, normalizeWord, distinctWords, LINES_PER_PAGE };
