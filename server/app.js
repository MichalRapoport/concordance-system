'use strict';

// The Express app: middleware and every API route, without starting a server,
// so server.js (and anything else) can listen on it.

const express = require('express');
const cors = require('cors');

const { query } = require('#config/db');
const { logger } = require('#utils/logger');

const app = express();
// Only our client may call the API, so other websites can't read or replace the database.
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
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

module.exports = app;
