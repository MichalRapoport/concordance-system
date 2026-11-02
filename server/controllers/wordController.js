'use strict';

const { getConnection } = require('#config/db');
const { logger } = require('#utils/logger');

// Pure function — accepts a client so tests can call it inside a rolled-back transaction.
async function fetchWords(client, { docId } = {}) {
  if (docId !== undefined) {
    const result = await client.query(
      `SELECT w.id AS word_id, w.word_text, w.char_length,
              count(o.id)::int AS frequency_count
         FROM words w
         JOIN occurrences o ON o.word_id = w.id
        WHERE o.doc_id = $1
        GROUP BY w.id, w.word_text, w.char_length
        ORDER BY w.word_text`,
      [docId]
    );
    return result.rows;
  }

  const result = await client.query(
    `SELECT wf.word_id, wf.word_text, w.char_length, wf.frequency_count
       FROM word_frequencies wf
       JOIN words w ON w.id = wf.word_id
      ORDER BY wf.word_text`
  );
  return result.rows;
}

// Pure function — accepts a client so tests can call it inside a rolled-back transaction.
async function fetchWordOccurrences(client, { wordText, docId } = {}) {
  const docFilter = docId !== undefined ? 'AND o.doc_id = $2' : '';
  const params = docId !== undefined ? [wordText, docId] : [wordText];

  const result = await client.query(
    `SELECT o.doc_id,
            d.file_name,
            d.title,
            o.token_order,
            o.sentence_num,
            dl.page_num,
            dl.line_num,
            dl.paragraph_num,
            dl.stanza_num,
            dl.line_in_stanza
       FROM words w
       JOIN occurrences o ON o.word_id = w.id
       JOIN document_lines dl ON dl.doc_id = o.doc_id AND dl.line_num = o.line_num
       JOIN documents d ON d.id = o.doc_id
      WHERE w.word_text = $1 ${docFilter}
      ORDER BY o.doc_id, o.token_order`,
    params
  );
  return result.rows;
}

// GET /api/words?doc_id=X
async function listWords(req, res) {
  const { doc_id } = req.query;
  let docId;

  if (doc_id !== undefined) {
    docId = parseInt(doc_id, 10);
    if (!Number.isInteger(docId) || docId <= 0) {
      return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
    }
  }

  const client = await getConnection();
  try {
    const words = await fetchWords(client, { docId });
    const response = { ok: true, words };
    if (docId !== undefined) response.doc_id = docId;
    return res.json(response);
  } catch (err) {
    logger.error('listWords failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch word list' });
  } finally {
    client.release();
  }
}

// GET /api/words/:wordText/index?doc_id=X
async function getWordIndex(req, res) {
  const wordText = req.params.wordText?.toLowerCase();
  const { doc_id } = req.query;

  if (!wordText) {
    return res.status(400).json({ ok: false, error: 'wordText is required' });
  }

  let docId;
  if (doc_id !== undefined) {
    docId = parseInt(doc_id, 10);
    if (!Number.isInteger(docId) || docId <= 0) {
      return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
    }
  }

  const client = await getConnection();
  try {
    const occurrences = await fetchWordOccurrences(client, { wordText, docId });
    if (occurrences.length === 0) {
      return res.status(404).json({ ok: false, error: `word "${wordText}" not found` });
    }
    return res.json({ ok: true, word: wordText, occurrences });
  } catch (err) {
    logger.error('getWordIndex failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch word index' });
  } finally {
    client.release();
  }
}

module.exports = { listWords, getWordIndex, fetchWords, fetchWordOccurrences };
