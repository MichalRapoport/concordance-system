'use strict';

const { Router } = require('express');
const { asyncHandler } = require('#middleware/asyncHandler');
const { getStatistics } = require('#controllers/statisticsController');

const router = Router();
router.get('/', asyncHandler(getStatistics));

module.exports = router;
