'use strict';

const { logger } = require('#utils/logger');
const { ValidationError } = require('#utils/errors');
const { PG_ERRORS } = require('#utils/constants');
const { loadDocument, deleteDocument, findDocument } = require('#services/documentService');
const storage = require('#utils/documentStorage');
const { actorFrom } = require('#middleware/auth');

async function uploadDocument(req, res) {
  const { fileName, content, metadata } = req.body || {};
  // The server decides where the file is kept: storage/documents/<file name>.
  const filePath = fileName ? storage.storedPathFor(fileName) : undefined;
  try {
    const summary = await loadDocument({ fileName, filePath, content, metadata, actor: actorFrom(req) });
    // Written only after the text is in the index, so a rejected upload
    // (e.g. a duplicate) never overwrites a file that is already kept.
    try {
      await storage.saveText(filePath, content);
    } catch (writeError) {
      await deleteDocument(summary.doc_id).catch(() => {});
      logger.error('Saving the document file failed:', writeError.message);
      return res.status(500).json({ ok: false, error: 'could not save the file on the server' });
    }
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
    const document = await findDocument(docId);
    const deleted = await deleteDocument(docId, null, actorFrom(req));
    if (!deleted) return res.status(404).json({ ok: false, error: 'document not found' });
    if (document) {
      await storage.removeText(document.file_path).catch((error) => {
        logger.error('Removing the document file failed:', error.message);
      });
    }
    res.json({ ok: true });
  } catch (error) {
    logger.error('Document delete failed:', error.message);
    return res.status(500).json({ ok: false, error: 'delete failed' });
  }
}

// The whole text of one document, read from its stored file.
async function getDocumentText(req, res) {
  const docId = Number(req.params.id);
  if (!Number.isInteger(docId) || docId <= 0) {
    return res.status(400).json({ ok: false, error: 'invalid document id' });
  }
  try {
    const document = await findDocument(docId);
    if (!document) return res.status(404).json({ ok: false, error: 'document not found' });
    const text = await storage.readText(document.file_path);
    if (text === null) {
      return res.status(404).json({
        ok: false,
        error: 'the original file of this text is not kept on the server (load it again to see the full text)',
      });
    }
    res.json({ ok: true, document, text });
  } catch (error) {
    logger.error('Reading the document text failed:', error.message);
    return res.status(500).json({ ok: false, error: 'failed to read the text' });
  }
}

module.exports = { uploadDocument, removeDocument, getDocumentText };
