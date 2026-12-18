// One shared connection pool to the Supabase PostgreSQL database.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Pool, types } = require('pg');

// COUNT(*) comes back as BIGINT and AVG/DECIMAL as NUMERIC: turn both into normal JS numbers.
types.setTypeParser(20, (v) => parseInt(v, 10));
types.setTypeParser(1700, (v) => parseFloat(v));

if (!process.env.DATABASE_URL) {
  console.error('\n  DATABASE_URL is missing. Copy backend/.env.example to backend/.env and paste your Supabase connection string.\n');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // Supabase only accepts encrypted (SSL) connections
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});
pool.on('error', (err) => console.error('Database connection error:', err.message));

// query('SELECT ... WHERE id = $1', [id]) -> rows
const query = async (text, params) => (await pool.query(text, params)).rows;

// Runs fn(client) inside BEGIN ... COMMIT. Any error -> ROLLBACK, so nothing is half-saved.
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn({ query: async (t, p) => (await client.query(t, p)).rows, raw: client });
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, tx };
