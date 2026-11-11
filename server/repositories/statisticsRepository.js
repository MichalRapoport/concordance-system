'use strict';

async function fetchCorpusSummary(client, docId) {
  const whereOcc = docId !== undefined ? 'WHERE occ.doc_id = $1' : '';
  const whereDL  = docId !== undefined ? 'WHERE dl.doc_id = $1' : '';
  const params   = docId !== undefined ? [docId] : [];

  const docCountQuery = docId !== undefined
    ? client.query('SELECT count(*)::int AS cnt FROM documents WHERE id = $1', [docId])
    : client.query('SELECT count(*)::int AS cnt FROM documents');

  const [tokensRow, pagesRow, sentencesRow, docCountRow] = await Promise.all([
    client.query(
      `SELECT count(occ.id)::bigint              AS total_tokens,
              count(DISTINCT occ.word_id)::int   AS unique_words,
              coalesce(sum(w.char_length), 0)::bigint AS total_chars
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
      `SELECT coalesce(sum(distinct_sents), 0)::bigint AS total_sentences
         FROM (SELECT count(DISTINCT occ.sentence_num) AS distinct_sents
                 FROM occurrences occ ${whereOcc}
                GROUP BY occ.doc_id) sub`,
      params
    ),
    docCountQuery,
  ]);

  const documentCount = docCountRow.rows[0].cnt;
  const totalTokens    = parseInt(tokensRow.rows[0].total_tokens,    10);
  const totalChars     = parseInt(tokensRow.rows[0].total_chars,     10);
  const totalSentences = parseInt(sentencesRow.rows[0].total_sentences, 10);
  const { unique_words, total_pages } = { ...tokensRow.rows[0], ...pagesRow.rows[0] };

  return {
    document_count: documentCount,
    total_tokens:    totalTokens,
    unique_words,
    total_chars:     totalChars,
    total_pages,
    total_sentences: totalSentences,
    avg_word_length:     totalTokens    > 0 ? +(totalChars    / totalTokens).toFixed(2)    : 0,
    avg_sentence_length: totalSentences > 0 ? +(totalTokens   / totalSentences).toFixed(2) : 0,
    avg_page_length:     total_pages    > 0 ? +(totalTokens   / total_pages).toFixed(2)    : 0,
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
              count(DISTINCT w.id)::int  AS word_count,
              count(occ.id)::bigint      AS total_occurrences
         FROM occurrences occ
         JOIN words w ON w.id = occ.word_id
        WHERE occ.doc_id = $1
        GROUP BY w.char_length
        ORDER BY w.char_length`,
      [docId]
    );
    return result.rows.map((row) => ({ ...row, total_occurrences: parseInt(row.total_occurrences, 10) }));
  }
  const result = await client.query(
    `SELECT w.char_length,
            count(DISTINCT w.id)::int      AS word_count,
            sum(wf.frequency_count)::bigint AS total_occurrences
       FROM words w
       JOIN word_frequencies wf ON wf.word_id = w.id
      WHERE wf.frequency_count > 0
      GROUP BY w.char_length
      ORDER BY w.char_length`
  );
  return result.rows.map((row) => ({ ...row, total_occurrences: parseInt(row.total_occurrences, 10) }));
}

module.exports = { fetchCorpusSummary, fetchTopWords, fetchLengthDistribution };
