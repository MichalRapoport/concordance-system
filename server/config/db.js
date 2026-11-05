const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { logger } = require('#utils/logger');

if (!process.env.DB_PASSWORD) {
  throw new Error('DB_PASSWORD is not set. Copy server/.env.example to server/.env and set it.');
}

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'concordance',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'concordance',
};

let pool;

function initPool() {
  if (pool) return pool;
  pool = new Pool({
    ...dbConfig,
    max: 10,
    idleTimeoutMillis: 30000,
  });
  pool.on('error', (err) => {
    logger.error('Unexpected idle client error', err.message);
  });
  logger.info('PostgreSQL connection pool created');
  return pool;
}

async function getConnection() {
  if (!pool) initPool();
  return pool.connect();
}

async function query(text, params) {
  if (!pool) initPool();
  return pool.query(text, params);
}

// Runs fn(client) on a pooled connection and releases it afterwards. A
// client passed as `injected` (tests run inside their own transaction) is
// used as is and left open.
async function withConnection(fn, injected = null) {
  if (injected) return fn(injected);
  const client = await getConnection();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

// Runs fn(client) inside BEGIN/COMMIT, rolling back on error. A client whose
// ROLLBACK fails is released with that error so the pool discards it.
// `isolation` (e.g. 'REPEATABLE READ') and `readOnly` tune the transaction.
async function withTransaction(fn, injected = null, { isolation, readOnly = false } = {}) {
  if (injected) return fn(injected);
  const client = await getConnection();
  let releaseError;
  try {
    const modes = [isolation && `ISOLATION LEVEL ${isolation}`, readOnly && 'READ ONLY'];
    await client.query(['BEGIN', ...modes.filter(Boolean)].join(' '));
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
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

module.exports = {
  initPool,
  getConnection,
  query,
  withConnection,
  withTransaction,
  closePool,
  dbConfig,
};
