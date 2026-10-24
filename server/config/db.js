const oracledb = require('oracledb');
require('dotenv').config();

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

const dbConfig = {
  user: process.env.DB_USER || 'concordance',
  password: process.env.DB_PASSWORD || 'concordance',
  connectString: process.env.DB_CONNECT_STRING || 'localhost:1521/XEPDB1',
};

let pool;

async function initPool() {
  if (pool) return pool;
  pool = await oracledb.createPool({
    ...dbConfig,
    poolMin: 1,
    poolMax: 10,
    poolIncrement: 1,
  });
  console.log('Oracle connection pool created');
  return pool;
}

async function getConnection() {
  if (!pool) await initPool();
  return pool.getConnection();
}

async function closePool() {
  if (pool) {
    await pool.close(5);
    pool = undefined;
  }
}

module.exports = { initPool, getConnection, closePool, dbConfig };
