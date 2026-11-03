'use strict';

const express = require('express');
const { getKwic } = require('#controllers/kwicController');

const router = express.Router();

// GET /api/kwic — surrounding lines for one occurrence.
// Query: doc_id, token_order (identify the occurrence), context (lines before/after, 0-10, default 2).
router.get('/', getKwic);

module.exports = router;
