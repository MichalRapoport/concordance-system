const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { logger } = require('#utils/logger');

// Password must be provided explicitly (via .env). Failing loud here
// avoids silently connecting with a guessed/weak default.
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

// Returns a pooled client. Caller must call client.release().
async function getConnection() {
  if (!pool) initPool();
  return pool.connect();
}

// Convenience: run a one-off query without manual client handling.
async function query(text, params) {
  if (!pool) initPool();
  return pool.query(text, params);
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = { initPool, getConnection, query, closePool, dbConfig };
