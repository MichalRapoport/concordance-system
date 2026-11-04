'use strict';

const { escapeLikePattern, createParams } = require('#utils/sql');

// Words of one document (docId) or of the whole corpus, optionally narrowed to a
// prefix. The corpus list skips words left without occurrences by deleted documents.
function buildWordFilter({ docId, prefix }, param) {
  const prefixCondition = prefix ? `AND word.word_text LIKE ${param(`${escapeLikePattern(prefix)}%`)}` : '';
  if (docId !== undefined) {
    return {
      from: `words word JOIN occurrences occ ON occ.word_id = word.id AND occ.doc_id = ${param(docId)}`,
      where: `TRUE ${prefixCondition}`,
    };
  }
  return {
    from: 'words word JOIN word_frequencies freq ON freq.word_id = word.id',
    where: `freq.frequency_count > 0 ${prefixCondition}`,
  };
}

async function fetchWords(client, { docId, prefix, limit, offset = 0 } = {}) {
  const { values, param } = createParams();
  const { from, where } = buildWordFilter({ docId, prefix }, param);
  const perDocument = docId !== undefined;
  const result = await client.query(
    `SELECT word.id AS word_id, word.word_text, word.char_length,
            ${perDocument ? 'count(occ.id)::int' : 'freq.frequency_count'} AS frequency_count
       FROM ${from}
      WHERE ${where}
      ${perDocument ? 'GROUP BY word.id, word.word_text, word.char_length' : ''}
      ORDER BY word.word_text
      LIMIT ${param(limit ?? null)} OFFSET ${param(offset)}`,
    values
  );
  return result.rows;
}

async function countWords(client, { docId, prefix } = {}) {
  const { values, param } = createParams();
  const { from, where } = buildWordFilter({ docId, prefix }, param);
  const result = await client.query(
    `SELECT count(DISTINCT word.id)::int AS total FROM ${from} WHERE ${where}`,
    values
  );
  return result.rows[0].total;
}

async function fetchWordOccurrences(client, { wordText, docId } = {}) {
  const { values, param } = createParams();
  const docCondition = docId !== undefined ? `AND occ.doc_id = ${param(docId)}` : '';
  const result = await client.query(
    `SELECT occ.doc_id,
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
       JOIN documents doc ON doc.id = occ.doc_id
      WHERE word.word_text = ${param(wordText)} ${docCondition}
      ORDER BY occ.doc_id, occ.token_order`,
    values
  );
  return result.rows;
}

module.exports = { fetchWords, countWords, fetchWordOccurrences };
