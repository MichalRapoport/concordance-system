'use strict';

const { query } = require('#config/db');
const repo = require('#repositories/kwicRepository');

const pool = { query };

async function getKwic({ docId, tokenOrder, context }) {
  return repo.fetchKwic(pool, { docId, tokenOrder, context });
}

module.exports = { getKwic };
