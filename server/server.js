'use strict';

const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { initPool, query, closePool } = require('#config/db');
const { logger } = require('#utils/logger');

const app = express();
// Only our client may call the API, so other websites can't read or replace the database.
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'concordance-system' });
});

app.get('/api/db-health', async (req, res) => {
  try {
    const result = await query('SELECT count(*)::int AS documents FROM documents');
    res.json({ db: 'ok', result: result.rows });
  } catch (dbError) {
    logger.error('DB health check failed:', dbError.message);
    res.status(503).json({ db: 'unavailable' });
  }
});

app.use('/api/documents', require('#routes/documents'));
app.use('/api/words', require('#routes/words'));
app.use('/api/kwic', require('#routes/kwic'));
app.use('/api/groups', require('#routes/groups'));
app.use('/api/position', require('#routes/position'));
app.use('/api/phrases', require('#routes/phrases'));
app.use('/api/statistics', require('#routes/statistics'));
app.use('/api/xml', require('#routes/xml'));

const PORT = process.env.PORT || 3001;

async function start() {
  initPool();
  app.listen(PORT, () => {
    logger.info(`Concordance server listening on http://localhost:${PORT}`);
  });
}

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}, closing DB pool...`);
  try {
    await closePool();
  } catch (shutdownError) {
    logger.error('Error while closing DB pool:', shutdownError.message);
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
