'use strict';

// Every token of one document with its position in both coordinate systems.
// Nothing here is stored: positions are derived with window functions.
//  - line_in_page:          rank of the line within its page (blank lines are not stored)
//  - word_in_line:          rank of the token within its line
//  - sentence_in_paragraph: rank of the sentence within its paragraph. A sentence that
//                           runs across a paragraph break counts in both paragraphs,
//                           so every paragraph of unpunctuated lyrics has a sentence 1.
//  - word_in_sentence:      rank of the token within that paragraph's part of the sentence
const POSITIONED_TOKENS = `
  WITH line_pos AS (
    SELECT line_num, page_num, paragraph_num,
           ROW_NUMBER() OVER (PARTITION BY page_num ORDER BY line_num)::int AS line_in_page
      FROM document_lines
     WHERE doc_id = $1
  ),
  positioned AS (
    SELECT o.token_order, o.line_num, w.word_text,
           l.page_num, l.line_in_page, l.paragraph_num,
           ROW_NUMBER() OVER (PARTITION BY o.line_num ORDER BY o.token_order)::int AS word_in_line,
           DENSE_RANK() OVER (PARTITION BY l.paragraph_num ORDER BY o.sentence_num)::int
             AS sentence_in_paragraph,
           ROW_NUMBER() OVER (PARTITION BY l.paragraph_num, o.sentence_num ORDER BY o.token_order)::int
             AS word_in_sentence
      FROM occurrences o
      JOIN words w ON w.id = o.word_id
      JOIN line_pos l ON l.line_num = o.line_num
     WHERE o.doc_id = $1
  )`;

const UNIT_FILTERS = {
  line: 'page_num = $2 AND line_in_page = $3',
  sentence: 'paragraph_num = $2 AND sentence_in_paragraph = $3',
};

function toToken(row) {
  return {
    text: row.word_text,
    token_order: row.token_order,
    line_num: row.line_num,
    page: row.page_num,
    line: row.line_in_page,
    word_in_line: row.word_in_line,
    paragraph: row.paragraph_num,
    sentence: row.sentence_in_paragraph,
    word_in_sentence: row.word_in_sentence,
  };
}

// Tokens of one line (`kind = 'line'`, a = page, b = line in page) or one
// sentence (`kind = 'sentence'`, a = paragraph, b = sentence in paragraph).
async function fetchUnitTokens(client, { docId, kind, a, b }) {
  const result = await client.query(
    `${POSITIONED_TOKENS}
     SELECT * FROM positioned WHERE ${UNIT_FILTERS[kind]} ORDER BY token_order`,
    [docId, a, b]
  );
  return result.rows.map(toToken);
}

async function fetchTokenByOrder(client, { docId, tokenOrder }) {
  const result = await client.query(
    `${POSITIONED_TOKENS}
     SELECT * FROM positioned WHERE token_order = $2`,
    [docId, tokenOrder]
  );
  return result.rows[0] ? toToken(result.rows[0]) : null;
}

// Ranges for the input fields: lines on each page, sentences in each
// paragraph and the total word count. Returns null for an unknown document.
async function fetchBounds(client, docId) {
  const doc = await client.query('SELECT id, title, file_name FROM documents WHERE id = $1', [
    docId,
  ]);
  if (doc.rows.length === 0) return null;

  const result = await client.query(
    `WITH line_pos AS (
       SELECT line_num, page_num, paragraph_num FROM document_lines WHERE doc_id = $1
     ),
     pages AS (
       SELECT coalesce(json_agg(json_build_object('page', page_num, 'lines', lines) ORDER BY page_num), '[]')
                AS list
         FROM (SELECT page_num, count(*)::int AS lines FROM line_pos GROUP BY page_num) p
     ),
     paragraphs AS (
       SELECT coalesce(json_agg(json_build_object('paragraph', paragraph_num, 'sentences', sentences)
                                ORDER BY paragraph_num), '[]') AS list
         FROM (SELECT l.paragraph_num, count(DISTINCT o.sentence_num)::int AS sentences
                 FROM line_pos l
                 LEFT JOIN occurrences o ON o.doc_id = $1 AND o.line_num = l.line_num
                GROUP BY l.paragraph_num) p
     )
     SELECT pages.list AS pages, paragraphs.list AS paragraphs,
            (SELECT count(*)::int FROM occurrences WHERE doc_id = $1) AS total_words
       FROM pages, paragraphs`,
    [docId]
  );

  const { id, title, file_name: fileName } = doc.rows[0];
  const { pages, paragraphs, total_words: totalWords } = result.rows[0];
  return { doc_id: id, title, file_name: fileName, pages, paragraphs, total_words: totalWords };
}

module.exports = { fetchUnitTokens, fetchTokenByOrder, fetchBounds };
