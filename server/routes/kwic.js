'use strict';

const { Router } = require('express');
const { asyncHandler } = require('#middleware/asyncHandler');
const { getKwic } = require('#controllers/kwicController');

const router = Router();

router.get('/', asyncHandler(getKwic));

module.exports = router;
