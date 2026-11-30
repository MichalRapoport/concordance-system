'use strict';

// Statistics SQL. `docId` is optional in every query: NULL means "all texts".

// Raw counts: documents, words (all and distinct), characters and stanzas.
async function fetchCounts(client, docId) {
  const result = await client.query(
    `SELECT (SELECT count(*)::int FROM documents WHERE $1::int IS NULL OR id = $1) AS "documentCount",
            count(occ.id)::int                     AS "totalWords",
            count(DISTINCT occ.word_id)::int       AS "uniqueWords",
            coalesce(sum(word.char_length), 0)::int AS "totalChars",
            (SELECT count(*)::int
               FROM (SELECT DISTINCT doc_id, stanza_num FROM document_lines
                      WHERE ($1::int IS NULL OR doc_id = $1) AND stanza_num IS NOT NULL) stanzas
            ) AS "totalStanzas"
       FROM occurrences occ
       JOIN words word ON word.id = occ.word_id
      WHERE $1::int IS NULL OR occ.doc_id = $1`,
    [docId ?? null]
  );
  return result.rows[0];
}

// The `limit` most frequent words.
async function fetchTopWords(client, { docId, limit }) {
  const result = await client.query(
    `SELECT word.word_text AS "wordText", word.char_length AS "charLength", count(*)::int AS "frequencyCount"
       FROM occurrences occ
       JOIN words word ON word.id = occ.word_id
      WHERE $1::int IS NULL OR occ.doc_id = $1
      GROUP BY word.id
      ORDER BY "frequencyCount" DESC, word.word_text
      LIMIT $2`,
    [docId ?? null, limit]
  );
  return result.rows;
}

// For each word length: how many distinct words have it and how often they occur.
async function fetchLengthDistribution(client, docId) {
  const result = await client.query(
    `SELECT word.char_length AS "charLength",
            count(DISTINCT word.id)::int AS "wordCount",
            count(*)::int AS "totalOccurrences"
       FROM occurrences occ
       JOIN words word ON word.id = occ.word_id
      WHERE $1::int IS NULL OR occ.doc_id = $1
      GROUP BY word.char_length
      ORDER BY word.char_length`,
    [docId ?? null]
  );
  return result.rows;
}

module.exports = { fetchCounts, fetchTopWords, fetchLengthDistribution };
