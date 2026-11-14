'use strict';

// Table and column names come from BACKUP_TABLES (utils/xmlBuilder.js), never
// from the request, so they are safe to put into the SQL text.

const { bulkInsert } = require('#repositories/documentRepository');

async function fetchTable(client, { table, columns, orderBy }) {
  const result = await client.query(
    `SELECT ${columns.join(', ')} FROM ${table} ORDER BY ${orderBy.join(', ')}`
  );
  return result.rows;
}

async function truncateTables(client, tables) {
  await client.query(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
}

async function insertRows(client, { table, columns, hasIdentity }, rows) {
  await bulkInsert(client, table, columns, rows, { overridingSystemValue: hasIdentity });
}

// Moves the table's identity sequence past the largest imported id, so the
// next row inserted normally does not collide with a restored one.
async function resetIdentity(client, table) {
  await client.query(
    `SELECT setval(pg_get_serial_sequence($1, 'id'), coalesce((SELECT max(id) FROM ${table}), 0) + 1, false)`,
    [table]
  );
}

// The trigger rebuilds expression_text after each expression_words row.
// While a restore is inserting, an expression can be half built, and its
// partial text could clash with another expression's (UNIQUE). The backup
// already holds the final text, so the trigger is paused for the restore.
async function setExpressionTextSync(client, enabled) {
  await client.query(
    `ALTER TABLE expression_words ${enabled ? 'ENABLE' : 'DISABLE'} TRIGGER trg_sync_expression_text`
  );
}

module.exports = { fetchTable, truncateTables, insertRows, resetIdentity, setExpressionTextSync };
