'use strict';

const express = require('express');
const { uploadDocument } = require('#controllers/documentController');

const router = express.Router();

// POST /api/documents — tokenize + load a .txt document with metadata.
// Body: { fileName, content, filePath?, metadata? }
router.post('/', uploadDocument);

module.exports = router;
