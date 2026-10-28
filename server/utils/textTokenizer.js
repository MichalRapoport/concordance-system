'use strict';

// Pure tokenizer for M2. No DB access, no side effects — given the raw text
// of a .txt song-lyric document it returns the positional structure the loader
// writes into document_lines and occurrences.
//
// Tokenization rules (M2 decisions):
//   line       -> split on \n
//   page       -> every 40 non-blank lines: (line_num - 1) / 40 + 1
//   paragraph  -> blank-line-separated block (also a "stanza" for lyrics)
//   sentence   -> running counter, advanced on . ? ! terminators
//   token      -> running 1-based token_order over every emitted word
//   word_text  -> lowercased, outer punctuation stripped, non-empty
//   stem_text  -> equal to word_text (no real stemming, per M2 decision)
//
// Blank lines are structural separators only: they advance the paragraph/stanza
// counters but do NOT produce a document_lines row (line numbering counts only
// content lines, so page math stays aligned with stored lines).

const LINES_PER_PAGE = 40;

// Strip leading/trailing characters that are not letters, digits or an
// internal apostrophe/hyphen, then lowercase. Returns '' if nothing remains.
function normalizeWord(raw) {
  const trimmed = raw
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N}]+$/u, '');
  return trimmed.toLowerCase();
}

function isBlank(line) {
  return line.trim() === '';
}

// Split a content line into normalized word tokens, in order.
function wordsOf(line) {
  return line
    .split(/\s+/)
    .map(normalizeWord)
    .filter((w) => w.length > 0);
}

// Count sentence terminators (. ? !) in a chunk of text. Consecutive
// terminators (e.g. "?!" or "...") count as a single sentence boundary.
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

  let lineNum = 0; // content lines only (1-based once incremented)
  let tokenOrder = 0; // running token index across the document
  let sentenceNum = 1; // running sentence counter across the document

  let paragraphNum = 0; // becomes 1 at the first content line
  let stanzaNum = 0; // stanza == paragraph for lyrics
  let lineInStanza = 0; // resets to 1 at the start of each stanza
  let startNewParagraph = true; // a leading/after-blank line opens a new block

  for (const rawLine of rawLines) {
    if (isBlank(rawLine)) {
      // Blank line closes the current paragraph/stanza; the next content
      // line will open a fresh one. No row emitted.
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

    // Emit a token per word, splitting sentences as terminators are passed.
    // A terminator advances the sentence counter for subsequent words, so the
    // word carrying the terminator still belongs to the sentence it closes.
    const parts = rawLine.split(/(\s+)/); // keep separators to preserve order
    for (const part of parts) {
      if (/^\s+$/.test(part) || part === '') continue;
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
      // Advance sentence counter for any terminators within this part.
      sentenceNum += countSentenceEnds(part);
    }
  }

  return { lines, tokens };
}

// Distinct normalized words in a token list (helper for the loader's dedupe).
function distinctWords(tokens) {
  return [...new Set(tokens.map((t) => t.word_text))];
}

module.exports = { tokenize, normalizeWord, distinctWords, LINES_PER_PAGE };
