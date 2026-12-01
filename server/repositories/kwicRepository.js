'use strict';

// One row per word on the lines around word `tokenOrder` (`context` lines
// before and after it). A line with no words gives one row with token_order NULL.
async function fetchContextRows(client, { docId, tokenOrder, context = 2 }) {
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
  return result.rows;
}

module.exports = { fetchContextRows };
