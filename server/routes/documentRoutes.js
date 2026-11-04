'use strict';

const express = require('express');
const { uploadDocument, removeDocument } = require('#controllers/documentController');
const { searchDocuments, listSearchFacets } = require('#controllers/searchController');

const router = express.Router();

// POST /api/documents — tokenize + load a .txt document with metadata.
// Body: { fileName, content, filePath?, metadata? }
router.post('/', uploadDocument);

// GET /api/documents/search — filter documents by metadata and/or a contained word.
// Query: title, author, composer, performer, album (substring), genre (one or many),
//        yearFrom, yearTo (inclusive), word (single word, normalized like the tokenizer).
router.get('/search', searchDocuments);

// GET /api/documents/facets — distinct title/author/composer/performer/album/genre
// values and the publication-year range, used to populate the search filters.
router.get('/facets', listSearchFacets);

// DELETE /api/documents/:id — remove a document and all its occurrences.
router.delete('/:id', removeDocument);

module.exports = router;
