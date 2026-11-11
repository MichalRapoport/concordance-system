'use strict';

async function fetchCorpusSummary(client, docId) {
  const whereOcc = docId !== undefined ? 'WHERE occ.doc_id = $1' : '';
  const whereDL  = docId !== undefined ? 'WHERE dl.doc_id = $1' : '';
  const params   = docId !== undefined ? [docId] : [];

  const [tokensRow, pagesRow, sentencesRow] = await Promise.all([
    client.query(
      `SELECT count(occ.id)::int               AS total_tokens,
              count(DISTINCT occ.word_id)::int  AS unique_words,
              coalesce(sum(w.char_length), 0)::int AS total_chars
         FROM occurrences occ
         JOIN words w ON w.id = occ.word_id
         ${whereOcc}`,
      params
    ),
    client.query(
      `SELECT coalesce(sum(max_page), 0)::int AS total_pages
         FROM (SELECT max(dl.page_num) AS max_page
                 FROM document_lines dl ${whereDL}
                GROUP BY dl.doc_id) sub`,
      params
    ),
    client.query(
      `SELECT coalesce(sum(max_sent), 0)::int AS total_sentences
         FROM (SELECT max(occ.sentence_num) AS max_sent
                 FROM occurrences occ ${whereOcc}
                GROUP BY occ.doc_id) sub`,
      params
    ),
  ]);

  let documentCount;
  if (docId === undefined) {
    const docRow = await client.query('SELECT count(*)::int AS cnt FROM documents');
    documentCount = docRow.rows[0].cnt;
  } else {
    const docRow = await client.query('SELECT count(*)::int AS cnt FROM documents WHERE id = $1', [docId]);
    documentCount = docRow.rows[0].cnt;
  }

  const { total_tokens, unique_words, total_chars } = tokensRow.rows[0];
  const { total_pages }     = pagesRow.rows[0];
  const { total_sentences } = sentencesRow.rows[0];

  return {
    document_count: documentCount,
    total_tokens,
    unique_words,
    total_chars,
    total_pages,
    total_sentences,
    avg_word_length:    total_tokens   > 0 ? +(total_chars    / total_tokens).toFixed(2)   : 0,
    avg_sentence_length: total_sentences > 0 ? +(total_tokens / total_sentences).toFixed(2) : 0,
    avg_page_length:    total_pages    > 0 ? +(total_tokens   / total_pages).toFixed(2)    : 0,
  };
}

async function fetchTopWords(client, { docId, limit = 25 }) {
  if (docId !== undefined) {
    const result = await client.query(
      `SELECT w.word_text, w.char_length, count(occ.id)::int AS frequency_count
         FROM occurrences occ
         JOIN words w ON w.id = occ.word_id
        WHERE occ.doc_id = $1
        GROUP BY w.id, w.word_text, w.char_length
        ORDER BY frequency_count DESC
        LIMIT $2`,
      [docId, limit]
    );
    return result.rows;
  }
  const result = await client.query(
    `SELECT wf.word_text, w.char_length, wf.frequency_count
       FROM word_frequencies wf
       JOIN words w ON w.id = wf.word_id
      WHERE wf.frequency_count > 0
      ORDER BY wf.frequency_count DESC
      LIMIT $1`,
    [limit]
  );
  return result.rows;
}

async function fetchLengthDistribution(client, docId) {
  if (docId !== undefined) {
    const result = await client.query(
      `SELECT w.char_length,
              count(DISTINCT w.id)::int AS word_count,
              count(occ.id)::int        AS total_occurrences
         FROM occurrences occ
         JOIN words w ON w.id = occ.word_id
        WHERE occ.doc_id = $1
        GROUP BY w.char_length
        ORDER BY w.char_length`,
      [docId]
    );
    return result.rows;
  }
  const result = await client.query(
    `SELECT w.char_length,
            count(DISTINCT w.id)::int      AS word_count,
            sum(wf.frequency_count)::int   AS total_occurrences
       FROM words w
       JOIN word_frequencies wf ON wf.word_id = w.id
      WHERE wf.frequency_count > 0
      GROUP BY w.char_length
      ORDER BY w.char_length`
  );
  return result.rows;
}

module.exports = { fetchCorpusSummary, fetchTopWords, fetchLengthDistribution };
