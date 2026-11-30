'use strict';

const { Router } = require('express');
const { uploadDocument, removeDocument, getDocumentText } = require('../controllers/documentController');
const { searchDocuments, listSearchFacets } = require('../controllers/searchController');

const router = Router();

router.post('/', uploadDocument);
router.get('/search', searchDocuments);
router.get('/facets', listSearchFacets);
router.get('/:id/text', getDocumentText);
router.delete('/:id', removeDocument);

module.exports = router;
