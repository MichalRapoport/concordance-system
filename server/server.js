const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { initPool, query, closePool } = require('./config/db');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Basic health check.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'concordance-system' });
});

// DB health check — verifies the PostgreSQL connection pool works.
app.get('/api/db-health', async (req, res) => {
  try {
    const result = await query('SELECT 1 AS ok');
    res.json({ db: 'ok', result: result.rows });
  } catch (err) {
    console.error('DB health check failed:', err.message);
    res.status(503).json({ db: 'unavailable' });
  }
});

async function start() {
  // Create the pool up front. node-postgres connects lazily, so this
  // does not fail even if the database is not reachable yet — the first
  // query will surface any connection error.
  initPool();
  app.listen(PORT, () => {
    console.log(`Concordance server listening on http://localhost:${PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`Received ${signal}, closing DB pool...`);
  await closePool();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
