'use strict';

const db = require('#config/db');
const { NotFoundError } = require('#utils/errors');
const repo = require('#repositories/kwicRepository');

async function getKwic({ docId, tokenOrder, context }) {
  const kwic = await repo.fetchKwic(db, { docId, tokenOrder, context });
  if (!kwic) throw new NotFoundError('occurrence not found');
  return kwic;
}

module.exports = { getKwic };
