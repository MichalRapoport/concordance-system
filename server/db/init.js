const fs = require('fs');
const path = require('path');
const { getConnection, closePool } = require('#config/db');

const reset = process.argv.includes('--reset');

async function main() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  let sql = fs.readFileSync(schemaPath, 'utf8');
  if (reset) {
    const resetPath = path.join(__dirname, 'reset.sql');
    console.log(`--reset given: dropping all tables via ${resetPath}`);
    sql = fs.readFileSync(resetPath, 'utf8') + '\n' + sql;
  }
  console.log(`Applying schema from ${schemaPath} ...`);

  const client = await getConnection();
  let releaseError;
  try {
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('COMMIT');
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        releaseError = rollbackErr;
      }
      throw err;
    }
    console.log('Schema applied successfully.');

    const { rows } = await client.query(
      `SELECT table_name
         FROM information_schema.tables
        WHERE table_schema = 'public'
        ORDER BY table_name`
    );
    console.log('Tables:', rows.map((r) => r.table_name).join(', '));
  } finally {
    client.release(releaseError);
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
