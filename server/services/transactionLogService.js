'use strict';

// Records user actions in transactions_log. A success row is written inside
// the same transaction as the change, so it exists exactly when the change
// was committed. A failure row is written after the rollback, best-effort:
// if logging fails, the original error still reaches the caller.

const { query, withTransaction } = require('#config/db');
const { logger } = require('#utils/logger');
const repo = require('#repositories/transactionLogRepository');

const poolClient = { query: (text, params) => query(text, params) };

async function logFailure(client, entry, error) {
  try {
    await repo.insertLogEntry(client, { ...entry, status: 'failure', error: error.message });
  } catch (logError) {
    logger.error(`Could not log failed ${entry.action}:`, logError.message);
  }
}

// Runs work(client) in a transaction. describe(result) returns
// { entityId, details } for a change worth logging, or null when nothing
// changed (e.g. the row was not found), which writes no row.
// With an injected client (tests), a savepoint stands in for the transaction
// so a failure can still be logged on that client.
async function runLogged({ actor = null, action, entityType, describe }, work, injectedClient = null) {
  const entry = { actor, action, entityType };

  const logged = async (client) => {
    const result = await work(client);
    const description = describe(result);
    if (description) {
      await repo.insertLogEntry(client, { ...entry, ...description, status: 'success' });
    }
    return result;
  };

  if (!injectedClient) {
    try {
      return await withTransaction(logged);
    } catch (error) {
      await logFailure(poolClient, entry, error);
      throw error;
    }
  }

  await injectedClient.query('SAVEPOINT run_logged');
  try {
    const result = await logged(injectedClient);
    await injectedClient.query('RELEASE SAVEPOINT run_logged');
    return result;
  } catch (error) {
    await injectedClient.query('ROLLBACK TO SAVEPOINT run_logged');
    await injectedClient.query('RELEASE SAVEPOINT run_logged');
    await logFailure(injectedClient, entry, error);
    throw error;
  }
}

// A one-off event with no data change of its own, such as signing in.
async function logEvent({ actor = null, action, entityType = null, entityId = null, details = {} }) {
  try {
    await repo.insertLogEntry(poolClient, { actor, action, entityType, entityId, details, status: 'success' });
  } catch (logError) {
    logger.error(`Could not log ${action}:`, logError.message);
  }
}

module.exports = { runLogged, logEvent };
