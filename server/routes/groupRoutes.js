'use strict';

const express = require('express');
const {
  listGroups,
  postGroup,
  removeGroup,
  postWordToGroup,
  removeWordFromGroupHandler,
} = require('#controllers/groupController');

const router = express.Router();

router.get('/', listGroups);
router.post('/', postGroup);
router.delete('/:id', removeGroup);
router.post('/:id/words', postWordToGroup);
router.delete('/:id/words/:wordId', removeWordFromGroupHandler);

module.exports = router;
