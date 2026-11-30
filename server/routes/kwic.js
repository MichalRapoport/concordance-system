'use strict';

const { Router } = require('express');
const { getKwic } = require('../controllers/kwicController');

const router = Router();

router.get('/', getKwic);

module.exports = router;
