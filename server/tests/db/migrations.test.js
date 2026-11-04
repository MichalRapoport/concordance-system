'use strict';

process.env.LOG_LEVEL ??= 'error';

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { query, closePool } = require('#config/db');
const { migrate, listMigrationFiles } = require('#db/migrate');

after(closePool);

test('migration files follow the NNN_name.sql convention and are unique by number', () => {
  const files = listMigrationFiles();
  assert.ok(files.length > 0);
  const numbers = files.map((file) => file.slice(0, 3));
  assert.equal(new Set(numbers).size, numbers.length, 'two migrations share a number');
});

test('migrate() is idempotent and records every migration', async () => {
  await migrate();
  assert.deepEqual(await migrate(), [], 'a second run applies nothing');
  const { rows } = await query('SELECT name FROM schema_migrations');
  const recorded = new Set(rows.map((row) => row.name));
  for (const file of listMigrationFiles()) assert.ok(recorded.has(file), `${file} not recorded`);
});
