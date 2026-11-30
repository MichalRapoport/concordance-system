'use strict';

const express = require('express');
const { exportXml, importXml } = require('../controllers/xmlController');

// A full backup is far larger than the 100 kB the global JSON parser allows.
const xmlBody = express.text({ type: ['application/xml', 'text/xml'], limit: '50mb' });

const router = express.Router();
router.get('/export', exportXml);
router.post('/import', xmlBody, importXml);

module.exports = router;
