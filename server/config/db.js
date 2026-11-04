'use strict';

const { Pool } = require('pg');
const { env } = require('#config/env');
const { logger } = require('#utils/logger');

let pool;

function initPool() {
  if (pool) return pool;
  const { poolMax, idleTimeoutMillis, ...connection } = env.db;
  pool = new Pool({ ...connection, max: poolMax, idleTimeoutMillis });
  pool.on('error', (err) => {
    logger.error('Unexpected idle client error', err.message);
  });
  logger.info('PostgreSQL connection pool created');
  return pool;
}

async function getConnection() {
  return initPool().connect();
}

async function query(text, params) {
  return initPool().query(text, params);
}

// Runs fn(client) inside BEGIN/COMMIT, rolling back on error. When a client is
// passed in (e.g. a test's outer transaction), fn runs on it without a new transaction.
async function withTransaction(fn, existingClient = null) {
  if (existingClient) return fn(existingClient);
  const client = await getConnection();
  let releaseError;
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      // A connection that cannot roll back is broken: destroy it instead of pooling it.
      releaseError = rollbackErr;
    }
    throw err;
  } finally {
    client.release(releaseError);
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = { initPool, getConnection, query, withTransaction, closePool };
