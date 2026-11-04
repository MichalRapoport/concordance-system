'use strict';

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const { env } = require('#config/env');

const configuredLevel = LEVELS[env.logLevel] ?? LEVELS.info;

function emit(level, sink, args) {
  if (LEVELS[level] > configuredLevel) return;
  sink(`${new Date().toISOString()} [${level.toUpperCase()}]`, ...args);
}

const logger = {
  error: (...args) => emit('error', console.error, args),
  warn: (...args) => emit('warn', console.warn, args),
  info: (...args) => emit('info', console.log, args),
  debug: (...args) => emit('debug', console.log, args),
};

module.exports = { logger };
