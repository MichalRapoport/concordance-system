'use strict';

const express = require('express');
const { postWordToGroup, removeWordFromGroupHandler } = require('#controllers/groupController');

const router = express.Router();

// POST /api/group-members — add a word to a group. Body: { group_id, word_text }
router.post('/', postWordToGroup);

// DELETE /api/group-members/:groupId/:wordId — remove a word from a group.
router.delete('/:groupId/:wordId', removeWordFromGroupHandler);

module.exports = router;
