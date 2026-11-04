'use strict';

// Every token of ONE paragraph with its position in both coordinate systems.
// Nothing here is stored: positions are derived with window functions, and
// they are computed only inside the paragraph that holds the requested line,
// sentence or token, so a lookup costs O(paragraph), not O(document).
// A line never spans paragraphs, so the paragraph holds everything needed.
//  - line_in_page:          rank of the line within its page (blank lines are not
//                           stored), counted through the (doc_id, page_num, line_num) index
//  - word_in_line:          rank of the token within its line
//  - sentence_in_paragraph: rank of the sentence within its paragraph. A sentence that
//                           runs across a paragraph break counts in both paragraphs,
//                           so every paragraph of unpunctuated lyrics has a sentence 1.
//  - word_in_sentence:      rank of the token within that paragraph's part of the sentence
// `paragraphSql` is a constant SQL expression (one of PARAGRAPH_OF) that
// yields the paragraph number from the query parameters.
function positionedTokens(paragraphSql) {
  return `
  WITH scope AS (
    SELECT l.line_num, l.page_num, l.paragraph_num,
           (SELECT count(*) FROM document_lines p
             WHERE p.doc_id = $1 AND p.page_num = l.page_num AND p.line_num <= l.line_num
           )::int AS line_in_page
      FROM document_lines l
     WHERE l.doc_id = $1 AND l.paragraph_num = (${paragraphSql})
  ),
  positioned AS (
    SELECT o.token_order, o.line_num, w.word_text,
           l.page_num, l.line_in_page, l.paragraph_num,
           ROW_NUMBER() OVER (PARTITION BY o.line_num ORDER BY o.token_order)::int AS word_in_line,
           DENSE_RANK() OVER (ORDER BY o.sentence_num)::int AS sentence_in_paragraph,
           ROW_NUMBER() OVER (PARTITION BY o.sentence_num ORDER BY o.token_order)::int
             AS word_in_sentence
      FROM scope l
      JOIN occurrences o ON o.doc_id = $1 AND o.line_num = l.line_num
      JOIN words w ON w.id = o.word_id
  )`;
}

// The paragraph to compute positions in, from the query parameters ($1 = doc_id).
const PARAGRAPH_OF = {
  // $2 = page, $3 = line on that page
  page: `SELECT paragraph_num FROM document_lines
          WHERE doc_id = $1 AND page_num = $2
          ORDER BY line_num OFFSET $3 - 1 LIMIT 1`,
  // $2 = paragraph
  paragraph: 'SELECT $2::int',
  // $2 = token_order
  token: `SELECT l.paragraph_num FROM occurrences o
            JOIN document_lines l ON l.doc_id = o.doc_id AND l.line_num = o.line_num
           WHERE o.doc_id = $1 AND o.token_order = $2`,
};

// The line or sentence, by its coordinates ($2, $3) in each mode.
const UNIT_FILTERS = {
  page: 'page_num = $2 AND line_in_page = $3',
  paragraph: 'paragraph_num = $2 AND sentence_in_paragraph = $3',
};

// The line or sentence that holds token $2.
const UNIT_OF_TOKEN = {
  page: 'line_num = (SELECT line_num FROM positioned WHERE token_order = $2)',
  paragraph:
    'sentence_in_paragraph = (SELECT sentence_in_paragraph FROM positioned WHERE token_order = $2)',
};

// Legacy `kind` names, until positionService passes `mode`.
const MODE_OF_KIND = { line: 'page', sentence: 'paragraph' };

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

// Tokens of one line (mode 'page': a = page, b = line on the page) or one
// sentence (mode 'paragraph': a = paragraph, b = sentence in the paragraph).
async function fetchUnit(client, { docId, mode, a, b }) {
  const result = await client.query(
    `${positionedTokens(PARAGRAPH_OF[mode])}
     SELECT * FROM positioned WHERE ${UNIT_FILTERS[mode]} ORDER BY token_order`,
    [docId, a, b]
  );
  return result.rows.map(toToken);
}

// Tokens of the line or sentence that holds `tokenOrder`, in one query (the
// paragraph's positions are computed once). Empty if the token does not exist.
async function fetchUnitOfToken(client, { docId, mode, tokenOrder }) {
  const result = await client.query(
    `${positionedTokens(PARAGRAPH_OF.token)}
     SELECT * FROM positioned WHERE ${UNIT_OF_TOKEN[mode]} ORDER BY token_order`,
    [docId, tokenOrder]
  );
  return result.rows.map(toToken);
}

async function fetchUnitTokens(client, { docId, kind, a, b }) {
  return fetchUnit(client, { docId, mode: MODE_OF_KIND[kind], a, b });
}

async function fetchTokenByOrder(client, { docId, tokenOrder }) {
  const result = await client.query(
    `${positionedTokens(PARAGRAPH_OF.token)}
     SELECT * FROM positioned WHERE token_order = $2`,
    [docId, tokenOrder]
  );
  return result.rows[0] ? toToken(result.rows[0]) : null;
}

// Cheap existence check plus the word count, for every lookup. token_order
// runs 1..N per document, so max() is a single probe of its unique index.
async function fetchDocumentSummary(client, docId) {
  const result = await client.query(
    `SELECT (SELECT coalesce(max(token_order), 0) FROM occurrences WHERE doc_id = $1)::int
              AS total_words
       FROM documents WHERE id = $1`,
    [docId]
  );
  return result.rows[0] ?? null;
}

// What one range check needs: how many pages (or paragraphs) the document has
// and how many lines are on page `a` (or sentences in paragraph `a`).
// Paragraph numbers only grow, so the last line's paragraph is the count.
const UNIT_BOUNDS = {
  page: `SELECT (SELECT coalesce(max(page_num), 0) FROM document_lines WHERE doc_id = $1)::int AS units,
                (SELECT count(*) FROM document_lines WHERE doc_id = $1 AND page_num = $2)::int AS size`,
  paragraph: `SELECT coalesce((SELECT paragraph_num FROM document_lines WHERE doc_id = $1
                               ORDER BY line_num DESC LIMIT 1), 0) AS units,
                    (SELECT count(DISTINCT o.sentence_num)
                       FROM document_lines l
                       JOIN occurrences o ON o.doc_id = l.doc_id AND o.line_num = l.line_num
                      WHERE l.doc_id = $1 AND l.paragraph_num = $2)::int AS size`,
};

async function fetchUnitBounds(client, { docId, mode, kind, a }) {
  const result = await client.query(UNIT_BOUNDS[mode ?? MODE_OF_KIND[kind]], [docId, a]);
  return result.rows[0];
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

module.exports = {
  fetchUnit,
  fetchUnitOfToken,
  fetchDocumentSummary,
  fetchUnitBounds,
  fetchUnitTokens,
  fetchTokenByOrder,
  fetchBounds,
};
