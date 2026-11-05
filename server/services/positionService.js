'use strict';

const { withConnection, withTransaction } = require('#config/db');
const { NotFoundError } = require('#utils/errors');
const repo = require('#repositories/positionRepository');

// The two ways to address a word. `params` are the request parameter names,
// and also the keys of `unit` and of every token's position. `preposition`
// joins them in messages ("Line 5 on page 2", "Sentence 2 of paragraph 3").
const MODES = {
  page: { params: ['page', 'line'], preposition: 'on' },
  paragraph: { params: ['paragraph', 'sentence'], preposition: 'of' },
};

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

async function getBounds(docId, injected) {
  const bounds = await withConnection((client) => repo.fetchBounds(client, docId), injected);
  if (!bounds) throw new NotFoundError('document not found', 'doc_id');
  return bounds;
}

// Explains an empty line or sentence. Out of range: a message that says what
// does exist, naming the offending parameter. Otherwise the unit is real but
// holds only punctuation, and nothing is thrown.
async function checkUnitExists(client, { docId, mode, a, b }) {
  const [aName, bName] = MODES[mode].params;
  const { units, size } = await repo.fetchUnitBounds(client, { docId, mode, a });
  if (a > units) {
    throw new NotFoundError(
      `${capitalize(aName)} ${a} does not exist: this text has ${plural(units, aName)}.`,
      aName
    );
  }
  if (b > size) {
    throw new NotFoundError(
      size === 0
        ? `${capitalize(aName)} ${a} has no words.`
        : `${capitalize(aName)} ${a} has only ${plural(size, bName)}.`,
      bName
    );
  }
}

// Resolves a position to its word. The position is either coordinates in the
// chosen mode (page/line or paragraph/sentence, plus an optional word number)
// or a token_order, which the client uses to step into the next unit. The
// result always holds the whole line or sentence, and the target word (if
// any) with its position in both coordinate systems. All reads share one
// snapshot, so a text deleted mid-lookup cannot mix old and new rows.
async function findPosition({ docId, mode, a, b, word = null, tokenOrder = null }, injected) {
  const [aName, bName] = MODES[mode].params;

  return withTransaction(
    async (client) => {
      const summary = await repo.fetchDocumentSummary(client, docId);
      if (!summary) throw new NotFoundError('document not found', 'doc_id');

      let tokens;
      let target = null;

      if (tokenOrder !== null) {
        tokens = await repo.fetchUnitOfToken(client, { docId, mode, tokenOrder });
        target = tokens.find((token) => token.token_order === tokenOrder);
        if (!target) {
          throw new NotFoundError(
            `Word #${tokenOrder} does not exist: this text has ${plural(summary.total_words, 'word')}.`,
            'word'
          );
        }
        [a, b] = [target[aName], target[bName]];
      } else {
        tokens = await repo.fetchUnit(client, { docId, mode, a, b });
        if (tokens.length === 0) await checkUnitExists(client, { docId, mode, a, b });

        if (word !== null) {
          const unitName = `${capitalize(bName)} ${b} ${MODES[mode].preposition} ${aName} ${a}`;
          if (tokens.length === 0) throw new NotFoundError(`${unitName} has no words.`, 'word');
          if (word > tokens.length) {
            throw new NotFoundError(
              `${unitName} has only ${plural(tokens.length, 'word')}.`,
              'word'
            );
          }
          target = tokens[word - 1];
        }
      }

      return {
        doc_id: docId,
        mode,
        unit: { [aName]: a, [bName]: b },
        tokens,
        target,
        total_words: summary.total_words,
      };
    },
    injected,
    { isolation: 'REPEATABLE READ', readOnly: true }
  );
}

module.exports = { MODES, findPosition, getBounds };
