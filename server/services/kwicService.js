'use strict';

const db = require('../config/db');
const repo = require('../repositories/kwicRepository');

async function getKwic({ docId, tokenOrder, context }) {
  return repo.fetchKwic(db, { docId, tokenOrder, context });
}

module.exports = { getKwic };
