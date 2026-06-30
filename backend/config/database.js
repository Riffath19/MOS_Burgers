/**
 * MySQL Connection Pool — uses mysql2/promise
 * Provides query(), getConnection(), transaction()
 */
const mysql  = require('mysql2/promise');
const logger = require('../utils/logger');

const pool = mysql.createPool({
  host:               process.env.DB_HOST     || 'localhost',
  port:               parseInt(process.env.DB_PORT) || 3306,
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME     || 'mos_burgers_db',
  waitForConnections: true,
  connectionLimit:    parseInt(process.env.DB_POOL_MAX) || 10,
  queueLimit:         0,
  charset:            'utf8mb4',
  timezone:           '+05:30',  // Asia/Colombo
});

// Promisified helpers ─────────────────────────────────────────

/**
 * Execute a parameterised query. Returns [rows, fields].
 */
async function query(sql, params = []) {
  try {
    const [rows, fields] = await pool.execute(sql, params);
    return [rows, fields];
  } catch (err) {
    logger.error(`DB Query Error: ${err.message}\nSQL: ${sql}`);
    throw err;
  }
}

/**
 * Get a raw connection for multi-statement work.
 */
async function getConnection() {
  return pool.getConnection();
}

/**
 * Run an async callback inside a transaction.
 * Automatically commits or rolls back.
 *
 * @param {Function} callback - async (conn) => { ... }
 */
async function transaction(callback) {
  const conn = await pool.getConnection();
  await conn.beginTransaction();
  try {
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { query, getConnection, transaction, pool };
