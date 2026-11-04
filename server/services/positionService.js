'use strict';

const { getConnection } = require('#config/db');
const { NotFoundError } = require('#utils/errors');
const repo = require('#repositories/positionRepository');

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

// Runs `work` on the given client (tests pass one inside a transaction) or on
// a pooled connection that is released afterwards.
async function withClient(work, existing) {
  if (existing) return work(existing);
  const client = await getConnection();
  try {
    return await work(client);
  } finally {
    client.release();
  }
}

// Like withClient, but the work sees one consistent snapshot: a text deleted
// or reloaded halfway through a lookup cannot mix old and new rows. A client
// passed in by a test is already inside its own transaction.
async function withSnapshot(work, existing) {
  if (existing) return work(existing);
  return withClient(async (client) => {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    try {
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  });
}

async function getBounds(docId, existing) {
  const bounds = await withClient((client) => repo.fetchBounds(client, docId), existing);
  if (!bounds) throw new NotFoundError('document not found', 'doc_id');
  return bounds;
}

// Checks the requested unit against the document so an out-of-range request
// gets a message that says what does exist. `units` is the number of pages
// (or paragraphs) and `size` the lines on page `a` (or sentences in paragraph `a`).
function checkUnitInRange({ units, size }, mode, a, b) {
  if (mode === 'page') {
    if (a > units) {
      throw new NotFoundError(
        `Page ${a} does not exist: this text has ${plural(units, 'page')}.`,
        'page'
      );
    }
    if (b > size) {
      throw new NotFoundError(`Page ${a} has only ${plural(size, 'line')}.`, 'line');
    }
    return;
  }

  if (a > units) {
    throw new NotFoundError(
      `Paragraph ${a} does not exist: this text has ${plural(units, 'paragraph')}.`,
      'paragraph'
    );
  }
  if (b > size) {
    throw new NotFoundError(
      size === 0
        ? `Paragraph ${a} has no words.`
        : `Paragraph ${a} has only ${plural(size, 'sentence')}.`,
      'sentence'
    );
  }
}

function describeUnit(mode, a, b) {
  return mode === 'page' ? `Line ${b} on page ${a}` : `Sentence ${b} of paragraph ${a}`;
}

// Resolves a position to its word. The position is either coordinates in the
// chosen mode (page/line or paragraph/sentence, plus an optional word number)
// or a token_order, which the client uses to step word by word. The result
// always holds the whole line or sentence, and the target word (if any) with
// its position in both coordinate systems.
async function findPosition({ docId, mode, a, b, word = null, tokenOrder = null }, existing) {
  const kind = mode === 'page' ? 'line' : 'sentence';

  return withSnapshot(async (client) => {
    const summary = await repo.fetchDocumentSummary(client, docId);
    if (!summary) throw new NotFoundError('document not found', 'doc_id');

    let target = null;

    if (tokenOrder !== null) {
      target = await repo.fetchTokenByOrder(client, { docId, tokenOrder });
      if (!target) {
        throw new NotFoundError(
          `Word #${tokenOrder} does not exist: this text has ${plural(summary.total_words, 'word')}.`,
          'word'
        );
      }
      a = mode === 'page' ? target.page : target.paragraph;
      b = mode === 'page' ? target.line : target.sentence;
    } else {
      checkUnitInRange(await repo.fetchUnitBounds(client, { docId, kind, a }), mode, a, b);
    }

    const tokens = await repo.fetchUnitTokens(client, { docId, kind, a, b });

    if (target === null && word !== null) {
      if (tokens.length === 0) {
        throw new NotFoundError(`${describeUnit(mode, a, b)} has no words.`, 'word');
      }
      if (word > tokens.length) {
        throw new NotFoundError(
          `${describeUnit(mode, a, b)} has only ${plural(tokens.length, 'word')}.`,
          'word'
        );
      }
      target = tokens[word - 1];
    }

    const unit = mode === 'page' ? { kind, page: a, line: b } : { kind, paragraph: a, sentence: b };

    return { doc_id: docId, mode, unit, tokens, target, total_words: summary.total_words };
  }, existing);
}

module.exports = { findPosition, getBounds };
