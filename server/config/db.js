'use strict';

// The PostgreSQL connection pool and the helpers every service uses:
//   query(text, params)        one statement on any free connection
//   withTransaction(fn)        several statements in one transaction
//   getConnection()            a dedicated connection (tests use it to roll back)

const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { logger } = require('../utils/logger');

if (!process.env.DB_PASSWORD) {
  throw new Error('DB_PASSWORD is not set. Copy server/.env.example to server/.env and set it.');
}

let pool;

function initPool() {
  if (pool) return pool;
  pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'concordance',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'concordance',
    max: 10,
    idleTimeoutMillis: 30000,
  });
  pool.on('error', (err) => logger.error('Unexpected idle client error:', err.message));
  logger.info('PostgreSQL connection pool created');
  return pool;
}

function query(text, params) {
  return initPool().query(text, params);
}

function getConnection() {
  return initPool().connect();
}

// Runs fn(client) between BEGIN and COMMIT, and rolls back if fn throws.
// Every transaction is READ COMMITTED unless the caller asks for another level
// (a multi-query read that needs one snapshot uses REPEATABLE READ).
// A `client` passed in (tests run inside their own transaction) is used as is.
async function withTransaction(fn, client = null, { isolation = 'READ COMMITTED', readOnly = false } = {}) {
  if (client) return fn(client);

  const connection = await getConnection();
  let brokenConnection;
  try {
    await connection.query(`BEGIN ISOLATION LEVEL ${isolation}${readOnly ? ' READ ONLY' : ''}`);
    const result = await fn(connection);
    await connection.query('COMMIT');
    return result;
  } catch (err) {
    await connection.query('ROLLBACK').catch((rollbackError) => {
      brokenConnection = rollbackError; // the pool throws this connection away
    });
    throw err;
  } finally {
    connection.release(brokenConnection);
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = { initPool, query, getConnection, withTransaction, closePool };
