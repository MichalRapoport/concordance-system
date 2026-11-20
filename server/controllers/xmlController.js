'use strict';

const { logger } = require('#utils/logger');
const { badRequest, sendError } = require('#utils/http');
const xmlService = require('#services/xmlService');
const { actorFrom } = require('#middleware/auth');

// SQLSTATE class 22 (data exception, e.g. "abc" as an id) and class 23
// (integrity violation, e.g. an occurrence of a missing word) mean the backup
// itself is wrong, not the server.
function isBadBackupData(err) {
  return /^2[23]/.test(err.code);
}

async function exportXml(req, res) {
  try {
    const xml = await xmlService.exportDatabase();
    const date = new Date().toISOString().slice(0, 10);
    return res.type('application/xml').attachment(`concordance-backup-${date}.xml`).send(xml);
  } catch (err) {
    return sendError(res, err, 'export the database');
  }
}

async function importXml(req, res) {
  const xmlText = typeof req.body === 'string' ? req.body : '';
  if (xmlText.trim() === '') {
    return badRequest(res, 'send the XML backup as the request body (Content-Type: application/xml)');
  }
  try {
    const counts = await xmlService.importDatabase(xmlText, null, actorFrom(req));
    logger.info('Database restored from XML backup:', JSON.stringify(counts));
    return res.json({ ok: true, counts });
  } catch (err) {
    if (isBadBackupData(err)) return badRequest(res, `invalid backup: ${err.message}`);
    return sendError(res, err, 'import the backup');
  }
}

module.exports = { exportXml, importXml };
