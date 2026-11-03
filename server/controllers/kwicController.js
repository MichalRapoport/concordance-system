'use strict';

const { logger } = require('#utils/logger');
const { getConnection } = require('#config/db');
const { parseNonNegativeInt, parsePositiveInt } = require('#utils/queryParams');

const DEFAULT_CONTEXT = 2;
const MAX_CONTEXT = 10;

// Full text is not stored, so the surrounding lines are rebuilt from the
// tokens in `occurrences` (lowercased words, no punctuation). The caller
// already has the occurrence's metadata from the word index, so only the
// lines are returned.
async function fetchKwic(client, { docId, tokenOrder, context = DEFAULT_CONTEXT }) {
  // One round trip: the CTE finds the target line, then the window around it.
  // LEFT JOINs keep lines that hold no tokens (e.g. blank lines). No rows
  // means the occurrence does not exist, since the target line always matches.
  const result = await client.query(
    `WITH target AS (
       SELECT line_num FROM occurrences WHERE doc_id = $1 AND token_order = $2
     )
     SELECT target.line_num AS target_line, line.line_num, occ.token_order, word.word_text
       FROM target
       JOIN document_lines line
         ON line.doc_id = $1
        AND line.line_num BETWEEN target.line_num - $3 AND target.line_num + $3
       LEFT JOIN occurrences occ ON occ.doc_id = line.doc_id AND occ.line_num = line.line_num
       LEFT JOIN words word ON word.id = occ.word_id
      ORDER BY line.line_num, occ.token_order`,
    [docId, tokenOrder, context]
  );

  if (result.rows.length === 0) return null;

  const lines = [];
  for (const row of result.rows) {
    let line = lines[lines.length - 1];
    if (!line || line.line_num !== row.line_num) {
      line = { line_num: row.line_num, tokens: [] };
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

  return { doc_id: docId, token_order: tokenOrder, line_num: result.rows[0].target_line, lines };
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

  const context =
    req.query.context === undefined ? DEFAULT_CONTEXT : parseNonNegativeInt(req.query.context);
  if (context === null || context > MAX_CONTEXT) {
    return res
      .status(400)
      .json({ ok: false, error: `context must be an integer between 0 and ${MAX_CONTEXT}` });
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

module.exports = { getKwic, fetchKwic };
