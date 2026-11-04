'use strict';

const { Router } = require('express');
const { listGroups, postGroup, removeGroup, postWordToGroup, removeWordFromGroupHandler } = require('#controllers/groupController');

const router = Router();

router.get('/', listGroups);
router.post('/', postGroup);
router.delete('/:id', removeGroup);

router.post('/members', postWordToGroup);
router.delete('/members/:groupId/:wordId', removeWordFromGroupHandler);

module.exports = router;
