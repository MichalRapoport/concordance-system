'use strict';

const { query } = require('#config/db');
const { logger } = require('#utils/logger');

// GET /api/words?doc_id=X
// Returns all distinct words in the corpus (or in one document), with frequency.
async function listWords(req, res) {
  const { doc_id } = req.query;

  try {
    if (doc_id) {
      const docId = parseInt(doc_id, 10);
      if (!Number.isInteger(docId) || docId <= 0) {
        return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
      }

      const result = await query(
        `SELECT w.id AS word_id, w.word_text, w.char_length,
                count(o.id)::int AS frequency_count
           FROM words w
           JOIN occurrences o ON o.word_id = w.id
          WHERE o.doc_id = $1
          GROUP BY w.id, w.word_text, w.char_length
          ORDER BY w.word_text`,
        [docId]
      );
      return res.json({ ok: true, doc_id: docId, words: result.rows });
    }

    const result = await query(
      `SELECT wf.word_id, wf.word_text, w.char_length, wf.frequency_count
         FROM word_frequencies wf
         JOIN words w ON w.id = wf.word_id
        ORDER BY wf.word_text`
    );
    return res.json({ ok: true, words: result.rows });
  } catch (err) {
    logger.error('listWords failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch word list' });
  }
}

// GET /api/words/:wordText/index?doc_id=X
// Returns every occurrence of a word with both position types:
//   type 1 — page_num + line_num
//   type 2 — paragraph_num + sentence_num
// plus stanza info (lyrics-specific) and the document name.
async function getWordIndex(req, res) {
  const wordText = req.params.wordText?.toLowerCase();
  const { doc_id } = req.query;

  if (!wordText) {
    return res.status(400).json({ ok: false, error: 'wordText is required' });
  }

  try {
    const docFilter = doc_id ? 'AND o.doc_id = $2' : '';
    const params = doc_id ? [wordText, parseInt(doc_id, 10)] : [wordText];

    if (doc_id && (!Number.isInteger(params[1]) || params[1] <= 0)) {
      return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
    }

    const result = await query(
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

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: `word "${wordText}" not found` });
    }

    return res.json({ ok: true, word: wordText, occurrences: result.rows });
  } catch (err) {
    logger.error('getWordIndex failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch word index' });
  }
}

module.exports = { listWords, getWordIndex };
