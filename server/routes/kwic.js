'use strict';

const { Router } = require('express');
const kwic = require('../controllers/kwicController');

const router = Router();

router.get('/', kwic.getKwic);

module.exports = router;
