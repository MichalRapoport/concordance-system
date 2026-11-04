'use strict';

const app = require('./app');
const { env } = require('#config/env');
const { initPool, closePool } = require('#config/db');
const { logger } = require('#utils/logger');

function start() {
  initPool();
  app.listen(env.port, () => {
    logger.info(`Concordance server listening on http://localhost:${env.port}`);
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
