/**
 * MOS Burgers — Migration Script
 * Run: node scripts/migrate.js
 * Executes schema.sql against the configured database
 */
require('dotenv').config();
const mysql = require('mysql2/promise');
const fs    = require('fs');
const path  = require('path');

async function migrate() {
  console.log('🔧 Running database migrations…\n');

  // Connect without database to create it first
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || 'localhost',
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
  });

  const dbName = process.env.DB_NAME || 'mos_burgers_db';
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${dbName}\``);
  console.log(`  ✓ Database "${dbName}" ready`);

  // Read and execute schema
  const schemaPath = path.join(__dirname, '../../database/schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');

  // Split by semicolon, filter blanks, execute each
  const statements = schema
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));

  let success = 0, skipped = 0;
  for (const stmt of statements) {
    try {
      await conn.query(stmt);
      success++;
    } catch (err) {
      if (err.code === 'ER_TABLE_EXISTS_ERROR' || err.code === 'ER_DUP_ENTRY') {
        skipped++;
      } else {
        console.warn(`  ⚠  Skipped: ${err.message.substring(0, 80)}`);
        skipped++;
      }
    }
  }

  console.log(`  ✓ ${success} statements executed, ${skipped} skipped`);
  await conn.end();
  console.log('\n✅ Migration complete!\n');
  process.exit(0);
}

migrate().catch(err => { console.error('Migration failed:', err.message); process.exit(1); });
