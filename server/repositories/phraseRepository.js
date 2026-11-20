'use strict';

// Finds a phrase in ONE statement, so everything it returns comes from the
// same snapshot of the data.
// $1 = the normalized words (text[]), $2 = a doc_id or NULL for every text,
// $3/$4 = limit/offset of the page, $5 = words of context on each side.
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
//             `matches` is used twice below, so Postgres computes it once.
// A match may run across a line, sentence or paragraph break, as song lyrics do.
// `line` and `sentence` are counted within their page and paragraph, the same
// way positionRepository counts them for /api/position.
async function searchPhrase(client, { words, docId, limit, offset, context }) {
  const result = await client.query(
    `WITH phrase AS (
       SELECT p.pos::int, p.word_text, f.word_id, coalesce(f.frequency_count, 0) AS freq
         FROM unnest($1::text[]) WITH ORDINALITY AS p(word_text, pos)
         LEFT JOIN word_frequencies f
                ON f.word_text = p.word_text AND f.word_text = ANY($1)
     ),
     anchor AS (
       SELECT * FROM phrase ORDER BY freq, pos LIMIT 1
     ),
     matches AS (
       SELECT o.doc_id,
              (o.token_order - a.pos + 1)::int AS start_token,
              (o.token_order - a.pos + cardinality($1))::int AS end_token
         FROM anchor a
         JOIN occurrences o ON o.word_id = a.word_id
        WHERE ($2::int IS NULL OR o.doc_id = $2)
          AND NOT EXISTS (
                SELECT 1 FROM phrase p
                 WHERE p.word_id IS DISTINCT FROM (
                         SELECT x.word_id FROM occurrences x
                          WHERE x.doc_id = o.doc_id
                            AND x.token_order = o.token_order - a.pos + p.pos))
     ),
     page AS (
       SELECT * FROM matches ORDER BY doc_id, start_token LIMIT $3 OFFSET $4
     )
     SELECT
       ($2::int IS NULL OR EXISTS (SELECT 1 FROM documents WHERE id = $2)) AS doc_found,

       -- how many matches each text holds
       (SELECT coalesce(json_agg(c ORDER BY c.doc_id), '[]')
          FROM (SELECT d.id AS doc_id, d.title, d.file_name, count(*)::int AS matches
                  FROM matches m JOIN documents d ON d.id = m.doc_id
                 GROUP BY d.id) c) AS documents,

       -- one page of matches with their position and the words around them
       (SELECT coalesce(json_agg(r ORDER BY r.doc_id, r.start_token), '[]')
          FROM (SELECT m.doc_id, d.title, d.file_name, m.start_token, m.end_token,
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
                                                 AND m.end_token + $5) AS tokens
                  FROM page m
                  JOIN documents d ON d.id = m.doc_id
                  JOIN occurrences o ON o.doc_id = m.doc_id AND o.token_order = m.start_token
                  JOIN document_lines l ON l.doc_id = o.doc_id AND l.line_num = o.line_num) r
       ) AS matches,

       -- the phrase words that are in no text, to explain an empty result
       ARRAY(SELECT word_text FROM phrase WHERE freq = 0
              GROUP BY word_text ORDER BY min(pos)) AS unknown_words`,
    [words, docId, limit, offset, context]
  );
  return result.rows[0];
}

module.exports = { searchPhrase };
