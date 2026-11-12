'use strict';

const { Router } = require('express');
const { uploadDocument, removeDocument } = require('#controllers/documentController');
const { searchDocuments, listSearchFacets } = require('#controllers/searchController');
const { requireAuth } = require('#middleware/auth');

const router = Router();

router.post('/', requireAuth, uploadDocument);
router.get('/search', searchDocuments);
router.get('/facets', listSearchFacets);
router.delete('/:id', requireAuth, removeDocument);

module.exports = router;
