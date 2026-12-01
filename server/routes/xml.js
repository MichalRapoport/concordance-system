'use strict';

const express = require('express');
const xml = require('../controllers/xmlController');

// A full backup is far larger than the 100 kB the global JSON parser allows,
// so the import route reads the body as text, up to 50 MB.
const xmlBody = express.text({ type: ['application/xml', 'text/xml'], limit: '50mb' });

const router = express.Router();

router.get('/export', xml.exportXml);
router.post('/import', xmlBody, xml.importXml);

module.exports = router;
