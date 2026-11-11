'use strict';

const express = require('express');
const cors = require('cors');

const { env } = require('#config/env');
const { query } = require('#config/db');
const { asyncHandler } = require('#middleware/asyncHandler');
const { requestLogger } = require('#middleware/requestLogger');
const { errorHandler, notFoundHandler } = require('#middleware/errorHandler');

const app = express();
app.use(cors({ origin: env.corsOrigins }));
app.use(express.json());
app.use(requestLogger);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, status: 'ok', service: 'concordance-system' });
});

// A failed query reaches errorHandler, which answers 503 for connection errors.
app.get(
  '/api/db-health',
  asyncHandler(async (req, res) => {
    const result = await query('SELECT count(*)::int AS documents FROM documents');
    res.json({ ok: true, db: 'ok', documents: result.rows[0].documents });
  })
);

app.use('/api/documents', require('#routes/documents'));
app.use('/api/words', require('#routes/words'));
app.use('/api/kwic', require('#routes/kwic'));
app.use('/api/groups', require('#routes/groups'));
app.use('/api/statistics', require('#routes/statistics'));

app.use('/api', notFoundHandler);
app.use(errorHandler);

module.exports = app;
