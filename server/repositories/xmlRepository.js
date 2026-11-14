'use strict';

// Table and column names come from BACKUP_TABLES (utils/xmlBuilder.js), never
// from the request, so they are safe to put into the SQL text.

const { bulkInsert } = require('#repositories/bulkInsert');

// PostgreSQL allows at most 65535 bind parameters in one statement.
const MAX_PARAMETERS = 65535;

async function fetchTable(client, { table, columns, orderBy }) {
  const result = await client.query(
    `SELECT ${columns.join(', ')} FROM ${table} ORDER BY ${orderBy.join(', ')}`
  );
  return result.rows;
}

// Identity sequences are moved by resetIdentity after the rows are restored.
async function truncateTables(client, tables) {
  await client.query(`TRUNCATE ${tables.join(', ')} CASCADE`);
}

// Inserts as many rows per statement as the parameter limit allows. Row
// triggers fire at the end of their statement, so trg_sync_expression_text
// sees every word of an expression at once and rebuilds its full text, never
// a half-built one that could clash with another expression's (UNIQUE).
async function insertRows(client, { table, columns, hasIdentity }, rows) {
  await bulkInsert(client, table, columns, rows, {
    batchSize: Math.floor(MAX_PARAMETERS / columns.length),
    overridingSystemValue: hasIdentity,
  });
}

// Moves the table's identity sequence past the largest imported id, so the
// next row inserted normally does not collide with a restored one.
async function resetIdentity(client, table) {
  await client.query(
    `SELECT setval(pg_get_serial_sequence($1, 'id'), coalesce((SELECT max(id) FROM ${table}), 0) + 1, false)`,
    [table]
  );
}

module.exports = { fetchTable, truncateTables, insertRows, resetIdentity };
