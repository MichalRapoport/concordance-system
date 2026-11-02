'use strict';

const express = require('express');
const { listWords, getWordIndex } = require('#controllers/wordController');

const router = express.Router();

router.get('/', listWords);
router.get('/:wordText/index', getWordIndex);

module.exports = router;
