'use strict';

const db = require('#config/db');
const repo = require('#repositories/searchRepository');

async function searchDocuments(filters) {
  return repo.findDocuments(db, filters);
}

async function getSearchFacets() {
  return repo.getSearchFacets(db);
}

module.exports = { searchDocuments, getSearchFacets };
