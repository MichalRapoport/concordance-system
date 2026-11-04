'use strict';

const { Router } = require('express');
const { asyncHandler } = require('#middleware/asyncHandler');
const {
  listGroups,
  createGroup,
  deleteGroup,
  addGroupMember,
  removeGroupMember,
} = require('#controllers/groupController');

const router = Router();

router.get('/', asyncHandler(listGroups));
router.post('/', asyncHandler(createGroup));
router.delete('/:id', asyncHandler(deleteGroup));

router.post('/members', asyncHandler(addGroupMember));
router.delete('/members/:groupId/:wordId', asyncHandler(removeGroupMember));

module.exports = router;
