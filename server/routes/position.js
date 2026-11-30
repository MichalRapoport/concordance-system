'use strict';

const { Router } = require('express');
const position = require('../controllers/positionController');

const router = Router();

router.get('/', position.getPosition);
router.get('/bounds', position.getPositionBounds);

module.exports = router;
