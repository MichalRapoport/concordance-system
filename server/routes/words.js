'use strict';

const { Router } = require('express');
const { listWords, getWordIndex } = require('../controllers/wordController');

const router = Router();

router.get('/', listWords);
router.get('/:wordText/index', getWordIndex);

module.exports = router;
