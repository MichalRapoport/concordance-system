'use strict';

const express = require('express');
const cors = require('cors');

const { query } = require('#config/db');
const { logger } = require('#utils/logger');

const app = express();
app.use(cors());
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

module.exports = app;
