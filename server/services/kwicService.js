'use strict';

const db = require('../config/db');
const repo = require('../repositories/kwicRepository');
const { NotFoundError } = require('../utils/http');

// The lines around one word, each line with its words in order; the word
// itself is marked is_target. Throws NotFoundError when the word does not exist.
async function getKwic({ docId, tokenOrder, context }, client = db) {
  const rows = await repo.fetchContextRows(client, { docId, tokenOrder, context });
  if (rows.length === 0) throw new NotFoundError('occurrence not found');

  // The rows come one per word, ordered by line: group them into lines.
  const lines = [];
  for (const row of rows) {
    let line = lines[lines.length - 1];
    if (!line || line.line_num !== row.line_num) {
      line = { line_num: row.line_num, tokens: [] };
      lines.push(line);
    }
    if (row.token_order !== null) {
      line.tokens.push({ text: row.word_text, token_order: row.token_order, is_target: row.token_order === tokenOrder });
    }
  }

  return { doc_id: docId, token_order: tokenOrder, line_num: rows[0].target_line, lines };
}

module.exports = { getKwic };
