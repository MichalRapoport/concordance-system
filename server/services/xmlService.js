'use strict';

// The extra topic: the whole database as one XML file, for backup or for
// moving the data to another database system, and restoring from that file.

const db = require('../config/db');
const repo = require('../repositories/xmlRepository');
const { BACKUP_TABLES, buildBackupXml, parseBackupXml } = require('../utils/xmlBuilder');
const { ValidationError } = require('../utils/http');
const { logger } = require('../utils/logger');

// PostgreSQL error class 22 (bad data, e.g. "abc" as an id) or 23 (broken rule,
// e.g. an occurrence of a missing word): the backup file is wrong, not the server.
function isBadBackupData(err) {
  return /^2[23]/.test(err.code);
}

// Reads every table in one REPEATABLE READ, READ ONLY transaction, so all
// tables come from the same snapshot even while other requests are writing.
async function exportDatabase(client = null) {
  return db.withTransaction(
    async (tx) => {
      const tablesData = {};
      for (const tableDef of BACKUP_TABLES) {
        tablesData[tableDef.table] = await repo.fetchTable(tx, tableDef);
      }
      return buildBackupXml(tablesData);
    },
    client,
    { isolation: 'REPEATABLE READ', readOnly: true }
  );
}

// Replaces the whole database with the backup. The file is checked before the
// database is touched, and the restore is one transaction: if any row is
// rejected, nothing changes. Returns how many rows each table got.
async function importDatabase(xmlText, client = null) {
  if (typeof xmlText !== 'string' || xmlText.trim() === '') {
    throw new ValidationError('send the XML backup as the request body (Content-Type: application/xml)');
  }
  const tables = parseBackupXml(xmlText);

  try {
    const counts = await db.withTransaction(async (tx) => {
      await repo.truncateTables(tx, BACKUP_TABLES.map(({ table }) => table));

      const counts = {};
      for (const tableDef of BACKUP_TABLES) {
        const rows = tables[tableDef.table];
        await repo.insertRows(tx, tableDef, rows);
        if (tableDef.hasIdentity) await repo.resetIdentity(tx, tableDef.table);
        counts[tableDef.table] = rows.length;
      }
      return counts;
    }, client);

    logger.info('Database restored from XML backup:', JSON.stringify(counts));
    return counts;
  } catch (err) {
    if (isBadBackupData(err)) throw new ValidationError(`invalid backup: ${err.message}`);
    throw err;
  }
}

module.exports = { exportDatabase, importDatabase };
