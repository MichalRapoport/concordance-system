'use strict';

const express = require('express');
const { listGroups, postGroup, removeGroup } = require('#controllers/groupController');

const router = express.Router();

router.get('/', listGroups);
router.post('/', postGroup);
router.delete('/:id', removeGroup);

module.exports = router;
