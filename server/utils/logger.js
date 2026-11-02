'use strict';

// Minimal leveled logger for the server. Dependency-free wrapper around the
// console with timestamps and levels, so application code never calls
// console.* directly and the backend can be swapped for pino/winston later by
// changing only this file. Honors LOG_LEVEL (error|warn|info|debug).

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const configuredLevel = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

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
