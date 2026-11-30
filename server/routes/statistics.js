'use strict';

const { Router } = require('express');
const { getStatistics } = require('../controllers/statisticsController');

const router = Router();
router.get('/', getStatistics);

module.exports = router;
