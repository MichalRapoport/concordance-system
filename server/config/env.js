'use strict';

// The one place that reads process.env. Everything else imports these values.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy server/.env.example to server/.env and set it.`);
  }
  return value;
}

function integer(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer, got "${raw}"`);
  return value;
}

function list(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  return raw.split(',').map((item) => item.trim()).filter(Boolean);
}

const isTest = process.env.NODE_ENV === 'test';

const env = Object.freeze({
  port: integer('PORT', 3001),
  logLevel: process.env.LOG_LEVEL || 'info',
  // The Vite dev server proxies /api, so browsers only need CORS for other origins.
  corsOrigins: list('CORS_ORIGIN', ['http://localhost:5173']),
  db: Object.freeze({
    host: process.env.DB_HOST || 'localhost',
    port: integer('DB_PORT', 5432),
    user: process.env.DB_USER || 'concordance',
    password: required('DB_PASSWORD'),
    // Tests can point at a separate database; they fall back to DB_NAME.
    database: (isTest && process.env.DB_NAME_TEST) || process.env.DB_NAME || 'concordance',
    poolMax: integer('DB_POOL_MAX', 10),
    idleTimeoutMillis: integer('DB_IDLE_TIMEOUT_MS', 30000),
  }),
});

module.exports = { env };
