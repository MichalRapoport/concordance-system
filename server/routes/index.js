'use strict';

// Every /api route, in one place. Each feature file holds that feature's routes.

const { Router } = require('express');

const router = Router();

router.use('/documents', require('./documents'));
router.use('/words', require('./words'));
router.use('/kwic', require('./kwic'));
router.use('/groups', require('./groups'));
router.use('/position', require('./position'));
router.use('/phrases', require('./phrases'));
router.use('/statistics', require('./statistics'));
router.use('/xml', require('./xml'));

module.exports = router;
