'use strict';

// `docId` is optional in both queries: NULL means "in every text".

// Every distinct word that occurs, with its length and how many times it occurs.
async function fetchWords(client, { docId } = {}) {
  const result = await client.query(
    `SELECT word.id AS word_id, word.word_text, word.char_length, count(*)::int AS frequency_count
       FROM words word
       JOIN occurrences occ ON occ.word_id = word.id
      WHERE ($1::int IS NULL OR occ.doc_id = $1)
      GROUP BY word.id
      ORDER BY word.word_text`,
    [docId ?? null]
  );
  return result.rows;
}

// Every occurrence of one word with its position: document, page, line,
// paragraph, stanza and sentence.
async function fetchWordOccurrences(client, { wordText, docId } = {}) {
  const result = await client.query(
    `SELECT occ.doc_id, doc.file_name, doc.title, occ.token_order, occ.sentence_num,
            line.page_num, line.line_num, line.paragraph_num, line.stanza_num, line.line_in_stanza
       FROM words word
       JOIN occurrences occ ON occ.word_id = word.id
       JOIN document_lines line ON line.doc_id = occ.doc_id AND line.line_num = occ.line_num
       JOIN documents doc ON doc.id = occ.doc_id
      WHERE word.word_text = $1
        AND ($2::int IS NULL OR occ.doc_id = $2)
      ORDER BY occ.doc_id, occ.token_order`,
    [wordText, docId ?? null]
  );
  return result.rows;
}

module.exports = { fetchWords, fetchWordOccurrences };
