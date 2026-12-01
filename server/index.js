'use strict';

// The server: middleware, sign-in, the API routes, and startup/shutdown.

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
require('./config/passport');

const { initPool, query, closePool } = require('./config/db');
const { requireAuth } = require('./middleware/auth');
const { logger } = require('./utils/logger');

const PORT = process.env.PORT || 3001;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const app = express();

// Only our client may call the API. credentials: true lets the browser send the session cookie.
app.use(cors({ origin: process.env.CORS_ORIGIN || CLIENT_URL, credentials: true }));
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

// Signed-in answers must never come from the browser cache.
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

app.use('/auth', noStore, require('./routes/auth'));

// Health checks, open without sign-in (the e2e tests wait on db-health).
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'concordance-system' }));
app.get('/api/db-health', async (req, res) => {
  try {
    const result = await query('SELECT count(*)::int AS documents FROM documents');
    res.json({ db: 'ok', result: result.rows });
  } catch (err) {
    logger.error('DB health check failed:', err.message);
    res.status(503).json({ db: 'unavailable' });
  }
});

// Every other /api route needs a signed-in user.
app.use('/api', noStore, requireAuth, require('./routes/index'));

initPool();
app.listen(PORT, () => logger.info(`Concordance server listening on http://localhost:${PORT}`));

async function shutdown() {
  await closePool().catch((err) => logger.error('Error while closing DB pool:', err.message));
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
