'use strict';

// Reads the request, calls phraseService, sends the answer.

const phraseService = require('../services/phraseService');
const { readPhraseQuery } = require('../utils/helpers');
const { sendError } = require('../utils/http');

// GET /api/phrases/search?q=love%20you[&doc_id=1][&limit=25][&offset=0]
// Every place the words of q stand next to each other, in that order.
async function searchPhrases(req, res) {
  try {
    const result = await phraseService.searchPhrase(readPhraseQuery(req.query));
    return res.json({ ok: true, ...result });
  } catch (err) {
    return sendError(res, err, 'search the phrase');
  }
}

module.exports = { searchPhrases };
