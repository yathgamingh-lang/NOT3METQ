import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

const here = dirname(fileURLToPath(import.meta.url));

// Run schema changes only in the production Vercel build. Local and preview
// builds remain read-only; the SQL files are idempotent and run transactionally.
if (process.env.VERCEL !== '1' || process.env.VERCEL_ENV !== 'production') {
  console.log('Skipping production database migrations outside the production Vercel build.');
} else {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error('DATABASE_URL is required for production database migrations.');

  const migrationPaths = [
    resolve(here, '../src/db/migrations/0002_social_integrations.sql'),
    resolve(here, '../src/db/migrations/0003_developer_api_keys.sql'),
    resolve(here, '../src/db/migrations/0004_developer_api_rate_limits.sql'),
    resolve(here, '../src/db/migrations/0005_account_mfa.sql'),
    resolve(here, '../src/db/migrations/0006_security_enrollment.sql'),
  ];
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
      for (const path of migrationPaths) {
        await client.query(await readFile(path, 'utf8'));
        console.log(`Applied ${path.split('/').at(-1)}`);
      }
      await client.query('COMMIT');
      console.log('NOT3METQ production database migrations completed successfully.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}
