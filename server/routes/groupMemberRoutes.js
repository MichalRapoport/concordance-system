'use strict';

const express = require('express');
const { postWordToGroup, removeWordFromGroupHandler } = require('#controllers/groupController');

const router = express.Router();

router.post('/', postWordToGroup);
router.delete('/:groupId/:wordId', removeWordFromGroupHandler);

module.exports = router;
