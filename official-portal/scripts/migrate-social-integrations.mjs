import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(here, '../src/db/migrations/0002_social_integrations.sql');
const connectionString = process.env.DATABASE_URL?.trim();

if (!connectionString) {
  console.error('DATABASE_URL is required. Set it in your local environment; do not commit it.');
  process.exit(1);
}

const sql = await readFile(migrationPath, 'utf8');
const pool = new Pool({
  connectionString,
  ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  max: 1,
  connectionTimeoutMillis: 15000,
});

try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('Social integration migration 0002 applied successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} catch (error) {
  console.error('Social integration migration failed:', error instanceof Error ? error.message : 'Unknown database error');
  process.exitCode = 1;
} finally {
  await pool.end();
}
