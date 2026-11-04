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

async function getBounds(docId, existing) {
  const bounds = await withClient((client) => repo.fetchBounds(client, docId), existing);
  if (!bounds) throw new NotFoundError('document not found', 'doc_id');
  return bounds;
}

// Checks the requested unit against the document's bounds so an out-of-range
// request gets a message that says what does exist.
function checkUnitInRange(bounds, mode, a, b) {
  if (mode === 'page') {
    const page = bounds.pages.find((entry) => entry.page === a);
    if (!page) {
      throw new NotFoundError(
        `Page ${a} does not exist: this text has ${plural(bounds.pages.length, 'page')}.`,
        'page'
      );
    }
    if (b > page.lines) {
      throw new NotFoundError(`Page ${a} has only ${plural(page.lines, 'line')}.`, 'line');
    }
    return;
  }

  const paragraph = bounds.paragraphs.find((entry) => entry.paragraph === a);
  if (!paragraph) {
    throw new NotFoundError(
      `Paragraph ${a} does not exist: this text has ${plural(bounds.paragraphs.length, 'paragraph')}.`,
      'paragraph'
    );
  }
  if (b > paragraph.sentences) {
    throw new NotFoundError(
      paragraph.sentences === 0
        ? `Paragraph ${a} has no words.`
        : `Paragraph ${a} has only ${plural(paragraph.sentences, 'sentence')}.`,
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
  const bounds = await getBounds(docId, existing);
  const kind = mode === 'page' ? 'line' : 'sentence';

  return withClient(async (client) => {
    let target = null;

    if (tokenOrder !== null) {
      target = await repo.fetchTokenByOrder(client, { docId, tokenOrder });
      if (!target) {
        throw new NotFoundError(
          `Word #${tokenOrder} does not exist: this text has ${plural(bounds.total_words, 'word')}.`,
          'word'
        );
      }
      a = mode === 'page' ? target.page : target.paragraph;
      b = mode === 'page' ? target.line : target.sentence;
    } else {
      checkUnitInRange(bounds, mode, a, b);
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

    return { doc_id: docId, mode, unit, tokens, target, total_words: bounds.total_words };
  }, existing);
}

module.exports = { findPosition, getBounds };
