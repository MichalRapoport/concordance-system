'use strict';

const { logger } = require('#utils/logger');
const { parsePositiveInt } = require('#utils/queryParams');
const { listWords: listWordsSvc, getWordIndex: getWordIndexSvc } = require('#services/wordService');

async function listWords(req, res) {
  const { doc_id } = req.query;
  let docId;

  if (doc_id !== undefined) {
    docId = parsePositiveInt(doc_id);
    if (docId === null) {
      return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
    }
  }

  try {
    const words = await listWordsSvc({ docId });
    const response = { ok: true, words };
    if (docId !== undefined) response.doc_id = docId;
    return res.json(response);
  } catch (err) {
    logger.error('listWords failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch word list' });
  }
}

async function getWordIndex(req, res) {
  const wordText = req.params.wordText.toLowerCase();
  const { doc_id } = req.query;

  if (!wordText || wordText.length > 200) {
    return res.status(400).json({ ok: false, error: 'wordText must be between 1 and 200 characters' });
  }

  let docId;
  if (doc_id !== undefined) {
    docId = parsePositiveInt(doc_id);
    if (docId === null) {
      return res.status(400).json({ ok: false, error: 'doc_id must be a positive integer' });
    }
  }

  try {
    const occurrences = await getWordIndexSvc({ wordText, docId });
    return res.json({ ok: true, word: wordText, occurrences });
  } catch (err) {
    logger.error('getWordIndex failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch word index' });
  }
}

module.exports = { listWords, getWordIndex };
