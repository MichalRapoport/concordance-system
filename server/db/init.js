'use strict';

const fs = require('fs');
const path = require('path');
const { query, withTransaction, closePool } = require('#config/db');
const { logger } = require('#utils/logger');
const { migrate } = require('./migrate');

const reset = process.argv.includes('--reset');

async function main() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  let sql = fs.readFileSync(schemaPath, 'utf8');
  if (reset) {
    const resetPath = path.join(__dirname, 'reset.sql');
    logger.warn(`--reset given: dropping all tables via ${resetPath}`);
    sql = `${fs.readFileSync(resetPath, 'utf8')}\n${sql}`;
  }

  logger.info(`Applying schema from ${schemaPath} ...`);
  await withTransaction((client) => client.query(sql));
  logger.info('Schema applied successfully.');

  const applied = await migrate();
  logger.info(applied.length ? `Migrations applied: ${applied.join(', ')}` : 'No pending migrations.');

  const { rows } = await query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
  );
  logger.info('Tables:', rows.map((row) => row.table_name).join(', '));
}

main()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch(async (err) => {
    logger.error('Schema init failed:', err.message);
    await closePool();
    process.exit(1);
  });
