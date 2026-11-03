'use strict';

const { logger } = require('#utils/logger');
const { getConnection } = require('#config/db');

const DEFAULT_CONTEXT = 2;
const MAX_CONTEXT = 10;

// Full text is not stored, so the surrounding lines are rebuilt from the
// tokens in `occurrences` (lowercased words, no punctuation).
async function fetchKwic(client, { docId, tokenOrder, context = DEFAULT_CONTEXT }) {
  const targetResult = await client.query(
    `SELECT occ.line_num, word.word_text, doc.file_name, doc.title,
            line.page_num, line.paragraph_num, line.stanza_num, line.line_in_stanza,
            occ.sentence_num
       FROM occurrences occ
       JOIN words word ON word.id = occ.word_id
       JOIN documents doc ON doc.id = occ.doc_id
       JOIN document_lines line ON line.doc_id = occ.doc_id AND line.line_num = occ.line_num
      WHERE occ.doc_id = $1 AND occ.token_order = $2`,
    [docId, tokenOrder]
  );

  if (targetResult.rows.length === 0) return null;
  const target = targetResult.rows[0];

  // LEFT JOIN keeps lines that hold no tokens (e.g. blank lines) in the window.
  const linesResult = await client.query(
    `SELECT line.line_num, line.page_num, occ.token_order, word.word_text
       FROM document_lines line
       LEFT JOIN occurrences occ ON occ.doc_id = line.doc_id AND occ.line_num = line.line_num
       LEFT JOIN words word ON word.id = occ.word_id
      WHERE line.doc_id = $1
        AND line.line_num BETWEEN $2 AND $3
      ORDER BY line.line_num, occ.token_order`,
    [docId, target.line_num - context, target.line_num + context]
  );

  const lines = [];
  for (const row of linesResult.rows) {
    let line = lines[lines.length - 1];
    if (!line || line.line_num !== row.line_num) {
      line = { line_num: row.line_num, page_num: row.page_num, tokens: [] };
      lines.push(line);
    }
    if (row.token_order !== null) {
      line.tokens.push({
        text: row.word_text,
        token_order: row.token_order,
        is_target: row.token_order === tokenOrder,
      });
    }
  }

  return {
    doc_id: docId,
    file_name: target.file_name,
    title: target.title,
    context,
    target: {
      word: target.word_text,
      token_order: tokenOrder,
      line_num: target.line_num,
      page_num: target.page_num,
      paragraph_num: target.paragraph_num,
      sentence_num: target.sentence_num,
      stanza_num: target.stanza_num,
      line_in_stanza: target.line_in_stanza,
    },
    lines,
  };
}

function parsePositiveInt(value) {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

async function getKwic(req, res) {
  const docId = parsePositiveInt(req.query.doc_id);
  const tokenOrder = parsePositiveInt(req.query.token_order);

  if (docId === null) {
    return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
  }
  if (tokenOrder === null) {
    return res.status(400).json({ ok: false, error: 'token_order must be a positive integer' });
  }

  let context = DEFAULT_CONTEXT;
  if (req.query.context !== undefined) {
    context = Number(req.query.context);
    if (!Number.isInteger(context) || context < 0 || context > MAX_CONTEXT) {
      return res
        .status(400)
        .json({ ok: false, error: `context must be an integer between 0 and ${MAX_CONTEXT}` });
    }
  }

  const client = await getConnection();
  try {
    const kwic = await fetchKwic(client, { docId, tokenOrder, context });
    if (!kwic) {
      return res.status(404).json({ ok: false, error: 'occurrence not found' });
    }

    return res.json({ ok: true, ...kwic });
  } catch (err) {
    logger.error('getKwic failed:', err.message);

    return res.status(500).json({ ok: false, error: 'failed to fetch keyword in context' });
  } finally {
    client.release();
  }
}

module.exports = { getKwic, fetchKwic, DEFAULT_CONTEXT, MAX_CONTEXT };
