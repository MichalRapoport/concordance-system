// Applies server/db/schema.sql to the configured PostgreSQL database.
// Usage: node db/init.js   (from the server/ directory)
const fs = require('fs');
const path = require('path');
const { query, closePool } = require('../config/db');

async function main() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  console.log(`Applying schema from ${schemaPath} ...`);
  await query(sql);
  console.log('Schema applied successfully.');

  // Report the tables that now exist.
  const { rows } = await query(
    `SELECT table_name
       FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name`
  );
  console.log('Tables:', rows.map((r) => r.table_name).join(', '));
}

main()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('Schema init failed:', err.message);
    await closePool();
    process.exit(1);
  });
