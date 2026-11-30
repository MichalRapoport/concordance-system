'use strict';

const { Router } = require('express');
const words = require('../controllers/wordController');

const router = Router();

router.get('/', words.listWords);
router.get('/:wordText/index', words.getWordIndex);

module.exports = router;
