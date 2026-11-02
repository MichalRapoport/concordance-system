'use strict';

const express = require('express');
const { listWords, getWordIndex } = require('#controllers/wordController');

const router = express.Router();

// GET /api/words?doc_id=X
router.get('/', listWords);

// GET /api/words/:wordText/index?doc_id=X
router.get('/:wordText/index', getWordIndex);

module.exports = router;
