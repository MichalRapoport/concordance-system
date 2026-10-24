const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { initPool, getConnection, closePool } = require('./config/db');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Basic health check.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'concordance-system' });
});

// DB health check — verifies the Oracle connection pool works.
app.get('/api/db-health', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute('SELECT 1 AS ok FROM dual');
    res.json({ db: 'ok', result: result.rows });
  } catch (err) {
    res.status(503).json({ db: 'unavailable', error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

async function start() {
  // Try to warm the pool, but don't crash if the DB isn't up yet.
  try {
    await initPool();
  } catch (err) {
    console.warn(`DB pool not initialized (will retry on first request): ${err.message}`);
  }
  app.listen(PORT, () => {
    console.log(`Concordance server listening on http://localhost:${PORT}`);
  });
}

process.on('SIGINT', async () => {
  await closePool();
  process.exit(0);
});

start();
