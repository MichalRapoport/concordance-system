'use strict';

const db = require('#config/db');
const repo = require('#repositories/searchRepository');

async function searchDocuments(filters, page) {
  return repo.findDocuments(db, filters, page);
}

async function getSearchFacets() {
  return repo.getSearchFacets(db);
}

module.exports = { searchDocuments, getSearchFacets };
