'use strict';

const { Router } = require('express');
const { getPosition, getPositionBounds } = require('../controllers/positionController');

const router = Router();

router.get('/', getPosition);
router.get('/bounds', getPositionBounds);

module.exports = router;
