'use strict';

const { Router } = require('express');
const phrases = require('../controllers/phraseController');

const router = Router();

router.get('/search', phrases.searchPhrases);

module.exports = router;
