'use strict';

const { Router } = require('express');
const statistics = require('../controllers/statisticsController');

const router = Router();

router.get('/', statistics.getStatistics);

module.exports = router;
