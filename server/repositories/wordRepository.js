'use strict';

async function fetchWords(client, { docId } = {}) {
  if (docId !== undefined) {
    const result = await client.query(
      `SELECT word.id AS word_id, word.word_text, word.char_length,
              count(occ.id)::int AS frequency_count
         FROM words word
         JOIN occurrences occ ON occ.word_id = word.id
        WHERE occ.doc_id = $1
        GROUP BY word.id, word.word_text, word.char_length
        ORDER BY word.word_text`,
      [docId]
    );
    return result.rows;
  }

  const result = await client.query(
    `SELECT freq.word_id, freq.word_text, word.char_length, freq.frequency_count
       FROM word_frequencies freq
       JOIN words word ON word.id = freq.word_id
      WHERE freq.frequency_count > 0
      ORDER BY freq.word_text`
  );
  return result.rows;
}

async function fetchWordOccurrences(client, { wordText, docId } = {}) {
  const SELECT = `
    SELECT occ.doc_id,
           doc.file_name,
           doc.title,
           occ.token_order,
           occ.sentence_num,
           line.page_num,
           line.line_num,
           line.paragraph_num,
           line.stanza_num,
           line.line_in_stanza
      FROM words word
      JOIN occurrences occ ON occ.word_id = word.id
      JOIN document_lines line ON line.doc_id = occ.doc_id AND line.line_num = occ.line_num
      JOIN documents doc ON doc.id = occ.doc_id`;

  if (docId !== undefined) {
    const result = await client.query(
      `${SELECT} WHERE word.word_text = $1 AND occ.doc_id = $2 ORDER BY occ.doc_id, occ.token_order`,
      [wordText, docId]
    );
    return result.rows;
  }

  const result = await client.query(
    `${SELECT} WHERE word.word_text = $1 ORDER BY occ.doc_id, occ.token_order`,
    [wordText]
  );
  return result.rows;
}

module.exports = { fetchWords, fetchWordOccurrences };
