'use strict';

const { getConnection } = require('#config/db');
const repo = require('#repositories/kwicRepository');

async function getKwic({ docId, tokenOrder, context }) {
  const client = await getConnection();
  try {
    return await repo.fetchKwic(client, { docId, tokenOrder, context });
  } finally {
    client.release();
  }
}

module.exports = { getKwic };
