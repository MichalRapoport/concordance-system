'use strict';

const fs = require('fs');
const path = require('path');
const { query, withTransaction } = require('#config/db');
const { logger } = require('#utils/logger');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const MIGRATION_FILE = /^\d{3}_[a-z0-9_]+\.sql$/;

function listMigrationFiles() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => {
      if (MIGRATION_FILE.test(file)) return true;
      logger.warn(`Ignoring ${file}: migration files must be named NNN_snake_case.sql`);
      return false;
    })
    .sort();
}

// Applies every migration not yet recorded in schema_migrations, each in its own
// transaction together with its bookkeeping row. Returns the names applied.
async function migrate() {
  await query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name       VARCHAR(255) PRIMARY KEY,
       applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`
  );
  const { rows } = await query('SELECT name FROM schema_migrations');
  const applied = new Set(rows.map((row) => row.name));
  const pending = listMigrationFiles().filter((file) => !applied.has(file));

  for (const file of pending) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
    logger.info(`Applied migration ${file}`);
  }
  return pending;
}

module.exports = { migrate, listMigrationFiles };
