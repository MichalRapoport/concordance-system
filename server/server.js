'use strict';

require('dotenv').config();

const app = require('./app');
const { initPool, closePool } = require('#config/db');
const { logger } = require('#utils/logger');

const PORT = process.env.PORT || 3001;

function start() {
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
