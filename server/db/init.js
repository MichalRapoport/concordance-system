// Applies server/db/schema.sql to the configured PostgreSQL database.
// Usage: node db/init.js   (from the server/ directory)
const fs = require('fs');
const path = require('path');
const { getConnection, closePool } = require('../config/db');

async function main() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  console.log(`Applying schema from ${schemaPath} ...`);

  // Apply the whole schema atomically: if any statement fails, roll back so we
  // never leave a half-built schema behind.
  const client = await getConnection();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('Schema applied successfully.');

    const { rows } = await client.query(
      `SELECT table_name
         FROM information_schema.tables
        WHERE table_schema = 'public'
        ORDER BY table_name`
    );
    console.log('Tables:', rows.map((r) => r.table_name).join(', '));
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

main()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('Schema init failed:', err.message);
    await closePool();
    process.exit(1);
  });
