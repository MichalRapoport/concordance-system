'use strict';

// Reads the request, calls documentService, sends the answer.

const documentService = require('../services/documentService');
const { parseSearchFilters } = require('../utils/helpers');
const { PG_ERRORS, parsePositiveInt, badRequest, sendError } = require('../utils/http');

// POST /api/documents   body: { fileName, content, metadata }
async function uploadDocument(req, res) {
  const { fileName, content, metadata } = req.body || {};
  try {
    const document = await documentService.uploadDocument({ fileName, content, metadata });
    return res.status(201).json({ ok: true, document });
  } catch (err) {
    if (err.code === PG_ERRORS.UNIQUE_VIOLATION) {
      return res.status(409).json({ ok: false, error: 'document already loaded (duplicate file_path)' });
    }
    // A value too long for its column, or a CHECK constraint (e.g. the year).
    if (err.code === PG_ERRORS.STRING_TOO_LONG || err.code === PG_ERRORS.CHECK_VIOLATION) {
      return badRequest(res, err.message);
    }
    return sendError(res, err, 'load the document');
  }
}

// DELETE /api/documents/:id
async function deleteDocument(req, res) {
  const docId = parsePositiveInt(req.params.id);
  if (docId === null) return badRequest(res, 'invalid document id', 'id');
  try {
    await documentService.removeDocument(docId);
    return res.json({ ok: true });
  } catch (err) {
    return sendError(res, err, 'delete the document');
  }
}

// GET /api/documents/:id/text
async function getDocumentText(req, res) {
  const docId = parsePositiveInt(req.params.id);
  if (docId === null) return badRequest(res, 'invalid document id', 'id');
  try {
    const { document, text } = await documentService.getDocumentText(docId);
    return res.json({ ok: true, document, text });
  } catch (err) {
    return sendError(res, err, 'read the text');
  }
}

// GET /api/documents/search?title=..&author=..&genre=..&yearFrom=..&yearTo=..&word=..
async function searchDocuments(req, res) {
  try {
    const documents = await documentService.searchDocuments(parseSearchFilters(req.query));
    return res.json({ ok: true, documents });
  } catch (err) {
    return sendError(res, err, 'search documents');
  }
}

// GET /api/documents/facets
async function getSearchFacets(req, res) {
  try {
    const facets = await documentService.getSearchFacets();
    return res.json({ ok: true, facets });
  } catch (err) {
    return sendError(res, err, 'load the search options');
  }
}

module.exports = { uploadDocument, deleteDocument, getDocumentText, searchDocuments, getSearchFacets };
