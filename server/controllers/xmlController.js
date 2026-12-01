'use strict';

// Reads the request, calls xmlService, sends the answer.

const xmlService = require('../services/xmlService');
const { sendError } = require('../utils/http');

// GET /api/xml/export   downloads concordance-backup-<date>.xml
async function exportXml(req, res) {
  try {
    const xml = await xmlService.exportDatabase();
    const date = new Date().toISOString().slice(0, 10);
    return res.type('application/xml').attachment(`concordance-backup-${date}.xml`).send(xml);
  } catch (err) {
    return sendError(res, err, 'export the database');
  }
}

// POST /api/xml/import   body: the XML backup (Content-Type: application/xml)
async function importXml(req, res) {
  try {
    const counts = await xmlService.importDatabase(req.body);
    return res.json({ ok: true, counts });
  } catch (err) {
    return sendError(res, err, 'import the backup');
  }
}

module.exports = { exportXml, importXml };
