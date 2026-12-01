'use strict';

// Creates the tables (npm run db:init), or drops and re-creates them
// (npm run db:reset).

const fs = require('fs');
const path = require('path');
const { query, withTransaction, closePool } = require('../config/db');

const reset = process.argv.includes('--reset');

async function main() {
  let sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  if (reset) {
    console.log('--reset given: dropping all tables first');
    sql = fs.readFileSync(path.join(__dirname, 'reset.sql'), 'utf8') + '\n' + sql;
  }

  await withTransaction((client) => client.query(sql));
  console.log('Schema applied successfully.');

  const { rows } = await query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
  );
  console.log('Tables:', rows.map((row) => row.table_name).join(', '));
}

main()
  .catch((err) => {
    console.error('Schema init failed:', err.message);
    process.exitCode = 1;
  })
  .finally(closePool);
