'use strict';

const express = require('express');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
require('dotenv').config();
require('#config/passport');

const { initPool, query, closePool } = require('#config/db');
const { logger } = require('#utils/logger');
const { requireAuth } = require('#middleware/auth');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: false },
  }),
);
app.use(passport.initialize());
app.use(passport.session());

// Authenticated responses must never be served from the browser or back/forward cache.
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};
app.use('/auth', noStore);
app.use('/api', noStore);

app.use('/auth', require('#routes/auth'));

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

app.use('/api/documents', requireAuth, require('#routes/documents'));
app.use('/api/words', requireAuth, require('#routes/words'));
app.use('/api/kwic', requireAuth, require('#routes/kwic'));
app.use('/api/groups', requireAuth, require('#routes/groups'));
app.use('/api/position', requireAuth, require('#routes/position'));
app.use('/api/phrases', requireAuth, require('#routes/phrases'));
app.use('/api/statistics', requireAuth, require('#routes/statistics'));
app.use('/api/xml', requireAuth, require('#routes/xml'));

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
