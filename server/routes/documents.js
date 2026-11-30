'use strict';

const { Router } = require('express');
const documents = require('../controllers/documentController');

const router = Router();

router.post('/', documents.uploadDocument);
router.get('/search', documents.searchDocuments);
router.get('/facets', documents.getSearchFacets);
router.get('/:id/text', documents.getDocumentText);
router.delete('/:id', documents.deleteDocument);

module.exports = router;
