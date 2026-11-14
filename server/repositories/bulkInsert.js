'use strict';

// `conflictClause` is appended as is (e.g. "ON CONFLICT (word_text) DO NOTHING").
// `overridingSystemValue` lets the rows carry their own values for a
// GENERATED ALWAYS identity column (used when restoring a backup).
function buildBulkInsert(table, columns, rows, { conflictClause = '', overridingSystemValue = false } = {}) {
  const values = [];
  const rowPlaceholders = rows.map((row) => {
    const columnPlaceholders = row.map((value) => {
      values.push(value);
      return `$${values.length}`;
    });
    return `(${columnPlaceholders.join(',')})`;
  });
  const overriding = overridingSystemValue ? 'OVERRIDING SYSTEM VALUE ' : '';
  const text =
    `INSERT INTO ${table} (${columns.join(',')}) ${overriding}VALUES ${rowPlaceholders.join(',')} ${conflictClause}`.trim();
  return { text, values };
}

// Inserts `rows` (arrays of values in `columns` order), `batchSize` rows per
// INSERT statement.
async function bulkInsert(client, table, columns, rows, { batchSize = 1000, ...options } = {}) {
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const { text, values } = buildBulkInsert(table, columns, rows.slice(offset, offset + batchSize), options);
    await client.query(text, values);
  }
}

module.exports = { bulkInsert };
