'use strict';

const repo = require('../repositories/searchRepository');

async function searchDocuments(filters) {
  return repo.findDocuments(filters);
}

async function getSearchFacets() {
  return repo.getSearchFacets();
}

module.exports = { searchDocuments, getSearchFacets };
