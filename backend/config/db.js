const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    'DATABASE_URL environment variable is required to connect to PostgreSQL.'
  );
}

const isProduction = process.env.NODE_ENV === 'production';

const pool = new Pool({
  connectionString,
  ssl:
    process.env.DB_SSL === 'true' || isProduction
      ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' }
      : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Verifies connectivity to PostgreSQL and confirms the "Admin".users table is reachable.
 * @returns {Promise<void>}
 */
async function verifyDatabaseConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    await client.query('SELECT id FROM "Admin".users LIMIT 1');
  } finally {
    client.release();
  }
}

/**
 * Executes a parameterized SQL query against the PostgreSQL pool.
 * @param {string} text
 * @param {unknown[]} [params]
 */
function query(text, params = []) {
  return pool.query(text, params);
}

module.exports = {
  pool,
  query,
  verifyDatabaseConnection,
};
