'use strict';

const { withTransaction } = require('#config/db');
const { BACKUP_TABLES, buildBackupXml, parseBackupXml } = require('#utils/xmlBuilder');
const repo = require('#repositories/xmlRepository');
const { runLogged } = require('./transactionLogService');

// The whole database as one XML document. One read-only REPEATABLE READ
// transaction gives every table the same snapshot, so the file is consistent
// even while other requests are writing.
async function exportDatabase(injectedClient = null) {
  return withTransaction(
    async (client) => {
      const tablesData = {};
      for (const tableDef of BACKUP_TABLES) {
        tablesData[tableDef.table] = await repo.fetchTable(client, tableDef);
      }
      return buildBackupXml(tablesData);
    },
    injectedClient,
    { isolation: 'REPEATABLE READ', readOnly: true }
  );
}

// Replaces the whole database with the contents of a backup. The file is
// checked before the database is touched, and the restore runs in one
// transaction: if any row is rejected, the current data stays as it was.
// Returns the number of rows restored per table.
async function importDatabase(xmlText, injectedClient = null, actor = null) {
  const tables = parseBackupXml(xmlText);

  const logEntry = {
    actor,
    action: 'database.import',
    entityType: 'database',
    describe: (counts) => ({ entityId: null, details: { counts } }),
  };

  return runLogged(logEntry, async (client) => {
    await repo.truncateTables(client, BACKUP_TABLES.map(({ table }) => table));

    const counts = {};
    for (const tableDef of BACKUP_TABLES) {
      const rows = tables[tableDef.table];
      await repo.insertRows(client, tableDef, rows);
      if (tableDef.hasIdentity) await repo.resetIdentity(client, tableDef.table);
      counts[tableDef.table] = rows.length;
    }
    return counts;
  }, injectedClient);
}

module.exports = { exportDatabase, importDatabase };
