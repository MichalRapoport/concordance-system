'use strict';

const { Router } = require('express');
const { asyncHandler } = require('#middleware/asyncHandler');
const { uploadDocument, removeDocument } = require('#controllers/documentController');
const { searchDocuments, listSearchFacets } = require('#controllers/searchController');

const router = Router();

router.post('/', asyncHandler(uploadDocument));
router.get('/search', asyncHandler(searchDocuments));
router.get('/facets', asyncHandler(listSearchFacets));
router.delete('/:id', asyncHandler(removeDocument));

module.exports = router;
