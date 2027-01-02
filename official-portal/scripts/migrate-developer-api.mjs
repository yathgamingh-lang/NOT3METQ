import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import dotenv from 'dotenv';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../.env.local') });
const migrationPaths = [
  resolve(here, '../src/db/migrations/0003_developer_api_keys.sql'),
  resolve(here, '../src/db/migrations/0004_developer_api_rate_limits.sql'),
  resolve(here, '../src/db/migrations/0005_account_mfa.sql'),
  resolve(here, '../src/db/migrations/0007_chatgpt_oauth.sql'),
];
const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) {
  console.error('DATABASE_URL is required. Set it in your local environment; do not commit it.');
  process.exit(1);
}
const pool = new Pool({ connectionString, ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: false } : undefined, max: 1, connectionTimeoutMillis: 15000 });
try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const path of migrationPaths) await client.query(await readFile(path, 'utf8'));
    await client.query('COMMIT');
    console.log('NOT3METQ database migrations 0003 through 0005 and 0007 applied successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
} catch (error) {
  console.error('Developer API migration failed:', error instanceof Error ? error.message : 'Unknown database error');
  process.exitCode = 1;
} finally { await pool.end(); }
