'use strict';

const { Router } = require('express');
const groups = require('../controllers/groupController');

const router = Router();

router.get('/', groups.listGroups);
router.post('/', groups.createGroup);
router.patch('/:id', groups.renameGroup);
router.delete('/:id', groups.deleteGroup);
router.get('/:id/index', groups.getGroupIndex);

router.post('/members', groups.addWord);
router.delete('/members/:groupId/:wordId', groups.removeWord);

module.exports = router;
