'use strict';

const { Router } = require('express');
const { asyncHandler } = require('#middleware/asyncHandler');
const { listWords, getWordIndex } = require('#controllers/wordController');

const router = Router();

router.get('/', asyncHandler(listWords));
router.get('/:wordText/index', asyncHandler(getWordIndex));

module.exports = router;
