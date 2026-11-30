'use strict';

// Finding a word by its position in a text.
//
// A position is given in one of two modes:
//   page      → outer = page,      inner = line on that page
//   paragraph → outer = paragraph, inner = sentence in that paragraph
// plus an optional word number inside that line or sentence.

const db = require('../config/db');
const repo = require('../repositories/positionRepository');
const { NotFoundError } = require('../utils/http');

// For each mode: the request parameter names [outer, inner] (also the keys of
// every token's position), and the word that joins them in messages
// ("Line 5 on page 2", "Sentence 2 of paragraph 3").
const MODES = {
  page: { params: ['page', 'line'], preposition: 'on' },
  paragraph: { params: ['paragraph', 'sentence'], preposition: 'of' },
};

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

// How many lines each page has and how many sentences each paragraph has
// (the limits of the form's input fields).
async function getBounds(docId, client = db) {
  const bounds = await repo.fetchBounds(client, docId);
  if (!bounds) throw new NotFoundError('document not found', 'doc_id');
  return bounds;
}

// Called when a line or sentence came back empty, to explain why:
// the page/paragraph or the line/sentence is out of range (throws a message
// that says what does exist), or it is real but holds only punctuation (no throw).
async function checkUnitExists(client, { docId, mode, outer, inner }) {
  const [outerName, innerName] = MODES[mode].params;
  const { units, size } = await repo.fetchUnitBounds(client, { docId, mode, outer });

  if (outer > units) {
    throw new NotFoundError(
      `${capitalize(outerName)} ${outer} does not exist: this text has ${plural(units, outerName)}.`,
      outerName
    );
  }
  if (inner > size) {
    const message =
      size === 0
        ? `${capitalize(outerName)} ${outer} has no words.`
        : `${capitalize(outerName)} ${outer} has only ${plural(size, innerName)}.`;
    throw new NotFoundError(message, innerName);
  }
}

// Finds a line or sentence and, optionally, one word in it.
// Either by coordinates (outer, inner, optional word number) or by tokenOrder
// (the word's running number in the text, used to step to the next word).
// Returns the whole line/sentence (`tokens`) and the `target` word with its
// position in both modes. All reads run in one REPEATABLE READ snapshot, so a
// text deleted in the middle of the lookup cannot mix old and new rows.
async function findPosition({ docId, mode, outer, inner, word = null, tokenOrder = null }, client = null) {
  const [outerName, innerName] = MODES[mode].params;

  return db.withTransaction(
    async (tx) => {
      const summary = await repo.fetchDocumentSummary(tx, docId);
      if (!summary) throw new NotFoundError('document not found', 'doc_id');

      let tokens;
      let target = null;

      if (tokenOrder !== null) {
        // By running number: find the word, then read its coordinates.
        tokens = await repo.fetchUnitOfToken(tx, { docId, mode, tokenOrder });
        target = tokens.find((token) => token.token_order === tokenOrder);
        if (!target) {
          throw new NotFoundError(
            `Word #${tokenOrder} does not exist: this text has ${plural(summary.total_words, 'word')}.`,
            'word'
          );
        }
        outer = target[outerName];
        inner = target[innerName];
      } else {
        // By coordinates: read the line/sentence, then pick the word number.
        tokens = await repo.fetchUnit(tx, { docId, mode, outer, inner });
        if (tokens.length === 0) await checkUnitExists(tx, { docId, mode, outer, inner });

        if (word !== null) {
          const unitName = `${capitalize(innerName)} ${inner} ${MODES[mode].preposition} ${outerName} ${outer}`;
          if (tokens.length === 0) throw new NotFoundError(`${unitName} has no words.`, 'word');
          if (word > tokens.length) {
            throw new NotFoundError(`${unitName} has only ${plural(tokens.length, 'word')}.`, 'word');
          }
          target = tokens[word - 1];
        }
      }

      return {
        doc_id: docId,
        mode,
        unit: { [outerName]: outer, [innerName]: inner },
        tokens,
        target,
        total_words: summary.total_words,
      };
    },
    client,
    { isolation: 'REPEATABLE READ', readOnly: true }
  );
}

module.exports = { MODES, findPosition, getBounds };
