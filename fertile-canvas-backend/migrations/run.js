// migrations/run.js
require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'fertile_canvas',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

const isFresh = process.argv.includes('--fresh');

async function runMigrations() {
  const client = await pool.connect();
  try {
    console.log('🚀 Starting database migration...');
    console.log(`   Mode: ${isFresh ? 'FRESH (drop all)' : 'INCREMENTAL'}\n`);

    // Run all SQL files in order
    const migrationDir = path.join(__dirname);
    const files = fs.readdirSync(migrationDir)
      .filter(f => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const filePath = path.join(migrationDir, file);
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log(`  ▶ Running: ${file}`);
      await client.query(sql);
      console.log(`  ✅ Done: ${file}`);
    }

    console.log('\n✅ All migrations completed successfully!');
    console.log('\n📋 Tables created:');

    const tables = await client.query(`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename
    `);
    tables.rows.forEach(r => console.log(`   - ${r.tablename}`));

  } catch (err) {
    console.error('\n❌ Migration failed:', err.message);
    console.error(err.detail || '');
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations();
