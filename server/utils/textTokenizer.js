'use strict';

const LINES_PER_PAGE = 40;

function normalizeWord(raw) {
  const trimmed = raw.replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}]+$/u, '');
  return trimmed.toLowerCase();
}

function isBlank(line) {
  return line.trim() === '';
}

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

function distinctWords(tokens) {
  return [...new Set(tokens.map((token) => token.word_text))];
}

module.exports = { tokenize, normalizeWord, distinctWords, LINES_PER_PAGE };
