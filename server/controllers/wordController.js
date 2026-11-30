'use strict';

// Reads the request, calls wordService, sends the answer.

const wordService = require('../services/wordService');
const { readOptionalId, readWordParam } = require('../utils/helpers');
const { sendError } = require('../utils/http');

// GET /api/words[?doc_id=1]   every distinct word, in all texts or in one
async function listWords(req, res) {
  try {
    const docId = readOptionalId(req.query, 'doc_id');
    const words = await wordService.listWords(docId);
    return res.json({ ok: true, words, ...(docId !== undefined && { doc_id: docId }) });
  } catch (err) {
    return sendError(res, err, 'fetch the word list');
  }
}

// GET /api/words/:wordText/index[?doc_id=1]   every place the word occurs
async function getWordIndex(req, res) {
  try {
    const word = readWordParam(req.params);
    const docId = readOptionalId(req.query, 'doc_id');
    const occurrences = await wordService.getWordIndex(word, docId);
    return res.json({ ok: true, word, occurrences });
  } catch (err) {
    return sendError(res, err, 'fetch the word index');
  }
}

module.exports = { listWords, getWordIndex };
