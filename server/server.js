const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { initPool, query, closePool } = require('#config/db');
const documentRoutes = require('#routes/documentRoutes');
const wordRoutes = require('#routes/wordRoutes');
const kwicRoutes = require('#routes/kwicRoutes');
const groupRoutes = require('#routes/groupRoutes');
const groupMemberRoutes = require('#routes/groupMemberRoutes');
const { logger } = require('#utils/logger');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Basic health check.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'concordance-system' });
});

// DB health check — verifies the pool works and the M1 schema is in place.
app.get('/api/db-health', async (req, res) => {
  try {
    const result = await query('SELECT count(*)::int AS documents FROM documents');
    res.json({ db: 'ok', result: result.rows });
  } catch (err) {
    logger.error('DB health check failed:', err.message);
    res.status(503).json({ db: 'unavailable' });
  }
});

app.use('/api/documents', documentRoutes);
app.use('/api/words', wordRoutes);
app.use('/api/kwic', kwicRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/group-members', groupMemberRoutes);

async function start() {
  // Create the pool up front. node-postgres connects lazily, so this
  // does not fail even if the database is not reachable yet — the first
  // query will surface any connection error.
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
  } catch (err) {
    logger.error('Error while closing DB pool:', err.message);
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
