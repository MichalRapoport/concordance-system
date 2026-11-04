'use strict';

const express = require('express');
const { uploadDocument, removeDocument } = require('#controllers/documentController');
const { searchDocuments, listSearchFacets } = require('#controllers/searchController');

const router = express.Router();

router.post('/', uploadDocument);
router.get('/search', searchDocuments);
router.get('/facets', listSearchFacets);
router.delete('/:id', removeDocument);

module.exports = router;
