'use strict';

const { logger } = require('#utils/logger');
const { ValidationError } = require('#utils/errors');
const { PG_ERRORS } = require('#utils/constants');
const { loadDocument, deleteDocument } = require('#services/documentService');
const { actorFrom } = require('#middleware/auth');

async function uploadDocument(req, res) {
  const { fileName, content, metadata } = req.body || {};
  const filePath = req.body?.filePath || fileName;
  try {
    const summary = await loadDocument({ fileName, filePath, content, metadata, actor: actorFrom(req) });
    logger.info(
      `Loaded "${summary.file_name}" (doc_id ${summary.doc_id}): ${summary.lines} lines, ${summary.tokens} tokens`
    );
    res.status(201).json({ ok: true, document: summary });
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    if (error.code === PG_ERRORS.UNIQUE_VIOLATION) {
      return res.status(409).json({ ok: false, error: 'document already loaded (duplicate file_path)' });
    }
    if (error.code === PG_ERRORS.STRING_TOO_LONG || error.code === PG_ERRORS.CHECK_VIOLATION) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    logger.error('Document load failed:', error.message);
    return res.status(500).json({ ok: false, error: 'document load failed' });
  }
}

async function removeDocument(req, res) {
  const docId = Number(req.params.id);
  if (!Number.isInteger(docId) || docId <= 0) {
    return res.status(400).json({ ok: false, error: 'invalid document id' });
  }
  try {
    const deleted = await deleteDocument(docId, null, actorFrom(req));
    if (!deleted) return res.status(404).json({ ok: false, error: 'document not found' });
    res.json({ ok: true });
  } catch (error) {
    logger.error('Document delete failed:', error.message);
    return res.status(500).json({ ok: false, error: 'delete failed' });
  }
}

module.exports = { uploadDocument, removeDocument };
