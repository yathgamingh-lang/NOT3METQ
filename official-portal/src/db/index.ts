import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = process.env['DATABASE_URL']?.trim();
    const portRaw = process.env['SQL_PORT'];
    const parsedPort = portRaw ? Number.parseInt(portRaw, 10) : undefined;
    const useSsl = process.env['SQL_SSL'] === 'true';

    // Do not crash the entire Vercel Function during module import when the
    // database secret is missing. Public routes such as /api/health must still
    // start; database-backed routes will report their own connection error.
    global._postgresPool = new Pool(
      connectionString
        ? {
            connectionString,
            ssl: new URL(connectionString).searchParams.get('sslmode') === 'require'
              ? { rejectUnauthorized: false }
              : undefined,
            max: 10,
            connectionTimeoutMillis: 15000,
          }
        : {
            host: process.env['SQL_HOST'] || '127.0.0.1',
            user: process.env['SQL_USER'] || 'not3metq_unconfigured',
            password: process.env['SQL_PASSWORD'] || '',
            database: process.env['SQL_DB_NAME'] || 'not3metq_unconfigured',
            port: parsedPort && Number.isFinite(parsedPort) ? parsedPort : 5432,
            ssl: useSsl ? { rejectUnauthorized: false } : false,
            max: 10,
            connectionTimeoutMillis: 5000,
          },
    );

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
