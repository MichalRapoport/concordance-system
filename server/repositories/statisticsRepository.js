'use strict';

async function fetchCorpusSummary(client, docId) {
  const occurrencesFilter   = docId !== undefined ? 'WHERE occ.doc_id = $1' : '';
  const documentLinesFilter = docId !== undefined ? 'WHERE dl.doc_id = $1' : '';
  const queryParams         = docId !== undefined ? [docId] : [];

  const documentCountQuery = docId !== undefined
    ? client.query('SELECT count(*)::int AS document_count FROM documents WHERE id = $1', [docId])
    : client.query('SELECT count(*)::int AS document_count FROM documents');

  const [wordStatsRow, stanzaCountRow, sentenceCountRow, documentCountRow] = await Promise.all([
    client.query(
      `SELECT count(occ.id)::bigint              AS total_words,
              count(DISTINCT occ.word_id)::int   AS unique_words,
              coalesce(sum(w.char_length), 0)::bigint AS total_chars
         FROM occurrences occ
         JOIN words w ON w.id = occ.word_id
         ${occurrencesFilter}`,
      queryParams
    ),
    client.query(
      `SELECT coalesce(sum(distinct_stanzas), 0)::int AS total_stanzas
         FROM (SELECT count(DISTINCT dl.stanza_num) AS distinct_stanzas
                 FROM document_lines dl ${documentLinesFilter}
                GROUP BY dl.doc_id) sub`,
      queryParams
    ),
    client.query(
      `SELECT coalesce(sum(distinct_sentences), 0)::bigint AS total_sentences
         FROM (SELECT count(DISTINCT occ.sentence_num) AS distinct_sentences
                 FROM occurrences occ ${occurrencesFilter}
                GROUP BY occ.doc_id) sub`,
      queryParams
    ),
    documentCountQuery,
  ]);

  const documentCount  = documentCountRow.rows[0].document_count;
  const totalWords     = parseInt(wordStatsRow.rows[0].total_words, 10);
  const totalChars     = parseInt(wordStatsRow.rows[0].total_chars, 10);
  const totalSentences = parseInt(sentenceCountRow.rows[0].total_sentences, 10);
  const uniqueWords    = wordStatsRow.rows[0].unique_words;
  const totalStanzas   = stanzaCountRow.rows[0].total_stanzas;

  return {
    documentCount,
    totalWords,
    uniqueWords,
    totalChars,
    totalStanzas,
    totalSentences,
    avgWordLength:     totalWords     > 0 ? +(totalChars     / totalWords).toFixed(2)     : 0,
    avgSentenceLength: totalSentences > 0 ? +(totalWords     / totalSentences).toFixed(2) : 0,
    avgStanzaLength:   totalStanzas   > 0 ? +(totalWords     / totalStanzas).toFixed(2)   : 0,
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
    return result.rows.map((row) => ({
      wordText: row.word_text,
      charLength: row.char_length,
      frequencyCount: row.frequency_count,
    }));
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
  return result.rows.map((row) => ({
    wordText: row.word_text,
    charLength: row.char_length,
    frequencyCount: row.frequency_count,
  }));
}

async function fetchLengthDistribution(client, docId) {
  if (docId !== undefined) {
    const result = await client.query(
      `SELECT w.char_length, count(DISTINCT w.id)::int AS word_count, count(occ.id)::bigint AS total_occurrences
         FROM occurrences occ
         JOIN words w ON w.id = occ.word_id
        WHERE occ.doc_id = $1
        GROUP BY w.char_length
        ORDER BY w.char_length`,
      [docId]
    );
    return result.rows.map((row) => ({
      charLength: row.char_length,
      wordCount: row.word_count,
      totalOccurrences: parseInt(row.total_occurrences, 10),
    }));
  }
  const result = await client.query(
    `SELECT w.char_length, count(DISTINCT w.id)::int AS word_count, sum(wf.frequency_count)::bigint AS total_occurrences
       FROM words w
       JOIN word_frequencies wf ON wf.word_id = w.id
      WHERE wf.frequency_count > 0
      GROUP BY w.char_length
      ORDER BY w.char_length`
  );
  return result.rows.map((row) => ({
    charLength: row.char_length,
    wordCount: row.word_count,
    totalOccurrences: parseInt(row.total_occurrences, 10),
  }));
}

module.exports = { fetchCorpusSummary, fetchTopWords, fetchLengthDistribution };
