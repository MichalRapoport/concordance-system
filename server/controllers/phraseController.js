'use strict';

const { badRequest, sendError } = require('#utils/http');
const { parseNonNegativeInt, parsePositiveInt } = require('#utils/queryParams');
const phraseService = require('#services/phraseService');

// Caps the raw text; the service then allows at most 20 words.
const MAX_QUERY_LENGTH = 500;
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

// GET /api/phrases/search?q=love%20you[&doc_id=1][&limit=25][&offset=0]
async function searchPhrases(req, res) {
  const { q } = req.query;
  if (typeof q !== 'string') return badRequest(res, 'q is required', 'q');
  if (q.length > MAX_QUERY_LENGTH) {
    return badRequest(res, `q must not exceed ${MAX_QUERY_LENGTH} characters`, 'q');
  }

  let docId = null;
  if (req.query.doc_id !== undefined && req.query.doc_id !== '') {
    docId = parsePositiveInt(req.query.doc_id);
    if (docId === null) return badRequest(res, 'doc_id must be a positive integer', 'doc_id');
  }

  const limit = req.query.limit === undefined ? DEFAULT_LIMIT : parsePositiveInt(req.query.limit);
  if (limit === null || limit > MAX_LIMIT) {
    return badRequest(res, `limit must be an integer between 1 and ${MAX_LIMIT}`, 'limit');
  }

  const offset = req.query.offset === undefined ? 0 : parseNonNegativeInt(req.query.offset);
  if (offset === null) return badRequest(res, 'offset must be a non-negative integer', 'offset');

  try {
    const result = await phraseService.searchPhrase({ text: q, docId, limit, offset });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return sendError(res, err, 'search phrases');
  }
}

module.exports = { searchPhrases };
