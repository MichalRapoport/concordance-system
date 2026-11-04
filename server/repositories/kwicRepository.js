'use strict';

const { KWIC } = require('#utils/constants');

async function fetchKwic(client, { docId, tokenOrder, context = KWIC.DEFAULT_CONTEXT }) {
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

module.exports = { fetchKwic };
