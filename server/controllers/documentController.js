'use strict';

const { logger } = require('#utils/logger');
const { ValidationError } = require('#utils/errors');
const { parsePositiveInt } = require('#utils/queryParams');
const documentService = require('#services/documentService');

async function uploadDocument(req, res) {
  const { fileName, content, metadata } = req.body || {};
  const filePath = req.body?.filePath || fileName;
  const summary = await documentService.loadDocument({ fileName, filePath, content, metadata });
  logger.info(
    `Loaded "${summary.file_name}" (doc_id ${summary.doc_id}): ${summary.lines} lines, ${summary.tokens} tokens`
  );
  res.status(201).json({ ok: true, document: summary });
}

async function removeDocument(req, res) {
  const docId = parsePositiveInt(req.params.id);
  if (docId === null) throw new ValidationError('invalid document id');
  await documentService.deleteDocument(docId);
  res.json({ ok: true });
}

module.exports = { uploadDocument, removeDocument };
