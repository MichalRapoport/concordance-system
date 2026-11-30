'use strict';

const { Router } = require('express');
const { searchPhrases } = require('../controllers/phraseController');

const router = Router();

router.get('/search', searchPhrases);

module.exports = router;
