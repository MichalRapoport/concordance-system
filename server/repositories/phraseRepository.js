'use strict';

// Every place where the phrase's words stand next to each other, in order.
// $1 = the normalized words (text[]), $2 = a doc_id, or NULL for every text.
//
// A phrase match is N consecutive token_orders in one document. Instead of
// scanning every occurrence of every word, the search starts from the RAREST
// word of the phrase (the "anchor"), and for each of its occurrences looks up
// the other words at their expected positions:
//  - phrase:  the words numbered 1..N, with their id and corpus frequency.
//             A word that is in no text gets frequency 0, so it becomes the
//             anchor and the search ends at once with no matches.
//             `f.word_text = ANY($1)` lets Postgres count only these words
//             instead of building the whole word_frequencies view.
//  - anchor:  the rarest word and its position in the phrase.
//  - matches: where the anchor stands, minus its offset, is where the phrase
//             would start; it is a match when no phrase word is out of place.
//             Each check is one probe of the (doc_id, token_order) unique
//             index, and the check stops at the first word that is wrong.
// A match may run across a line, sentence or paragraph break, as song lyrics do.
const PHRASE_MATCHES = `
  WITH phrase AS (
    SELECT p.pos::int, f.word_id, coalesce(f.frequency_count, 0) AS freq
      FROM unnest($1::text[]) WITH ORDINALITY AS p(word_text, pos)
      LEFT JOIN word_frequencies f
             ON f.word_text = p.word_text AND f.word_text = ANY($1)
  ),
  anchor AS (
    SELECT * FROM phrase ORDER BY freq, pos LIMIT 1
  ),
  matches AS (
    SELECT o.doc_id, (o.token_order - a.pos + 1)::int AS start_token
      FROM anchor a
      JOIN occurrences o ON o.word_id = a.word_id
     WHERE ($2::int IS NULL OR o.doc_id = $2)
       AND NOT EXISTS (
             SELECT 1 FROM phrase p
              WHERE p.word_id IS DISTINCT FROM (
                      SELECT x.word_id FROM occurrences x
                       WHERE x.doc_id = o.doc_id
                         AND x.token_order = o.token_order - a.pos + p.pos))
  )`;

// How many matches each text holds, for the total and the per-text counts.
async function fetchMatchCounts(client, { words, docId = null }) {
  const result = await client.query(
    `${PHRASE_MATCHES}
     SELECT d.id AS doc_id, d.title, d.file_name, count(*)::int AS matches
       FROM matches m
       JOIN documents d ON d.id = m.doc_id
      GROUP BY d.id
      ORDER BY d.id`,
    [words, docId]
  );
  return result.rows;
}

// One page of matches, in text order, each with its position in both
// coordinate systems (counted the same way as /api/position) and the words
// around it: `tokens` runs from `context` words before the phrase to
// `context` words after it, each with its line, so the client can mark line
// breaks.
async function fetchMatchPage(client, { words, docId = null, limit, offset, context }) {
  const result = await client.query(
    `${PHRASE_MATCHES}
     SELECT m.doc_id, d.title, d.file_name,
            m.start_token,
            m.start_token + cardinality($1) - 1 AS end_token,
            l.line_num,
            l.page_num AS page,
            (SELECT count(*) FROM document_lines pl
              WHERE pl.doc_id = l.doc_id AND pl.page_num = l.page_num
                AND pl.line_num <= l.line_num)::int AS line,
            l.paragraph_num AS paragraph,
            (SELECT count(DISTINCT s.sentence_num) FROM document_lines pl
               JOIN occurrences s ON s.doc_id = pl.doc_id AND s.line_num = pl.line_num
              WHERE pl.doc_id = l.doc_id AND pl.paragraph_num = l.paragraph_num
                AND s.sentence_num <= o.sentence_num)::int AS sentence,
            (SELECT json_agg(json_build_object('token_order', c.token_order,
                                               'text', w.word_text,
                                               'line_num', c.line_num)
                             ORDER BY c.token_order)
               FROM occurrences c
               JOIN words w ON w.id = c.word_id
              WHERE c.doc_id = m.doc_id
                AND c.token_order BETWEEN m.start_token - $5
                                      AND m.start_token + cardinality($1) - 1 + $5) AS tokens
       FROM (SELECT * FROM matches ORDER BY doc_id, start_token LIMIT $3 OFFSET $4) m
       JOIN documents d ON d.id = m.doc_id
       JOIN occurrences o ON o.doc_id = m.doc_id AND o.token_order = m.start_token
       JOIN document_lines l ON l.doc_id = o.doc_id AND l.line_num = o.line_num
      ORDER BY m.doc_id, m.start_token`,
    [words, docId, limit, offset, context]
  );
  return result.rows;
}

// The words of the phrase that appear in no text, to explain an empty result.
async function fetchUnknownWords(client, words) {
  const result = await client.query(
    `SELECT p.word_text
       FROM unnest($1::text[]) WITH ORDINALITY AS p(word_text, pos)
      WHERE NOT EXISTS (SELECT 1 FROM occurrences o
                          JOIN words w ON w.id = o.word_id
                         WHERE w.word_text = p.word_text)
      ORDER BY p.pos`,
    [words]
  );
  return [...new Set(result.rows.map((row) => row.word_text))];
}

async function documentExists(client, docId) {
  const result = await client.query('SELECT 1 FROM documents WHERE id = $1', [docId]);
  return result.rowCount > 0;
}

module.exports = { fetchMatchCounts, fetchMatchPage, fetchUnknownWords, documentExists };
