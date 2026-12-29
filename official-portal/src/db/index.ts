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

    const hasSplitCredentials = Boolean(
      process.env['SQL_HOST'] &&
      process.env['SQL_USER'] &&
      process.env['SQL_PASSWORD'] &&
      process.env['SQL_DB_NAME']
    );

    if (!connectionString && !hasSplitCredentials) {
      throw new Error('Database configuration missing. Set DATABASE_URL or SQL_HOST, SQL_USER, SQL_PASSWORD and SQL_DB_NAME.');
    }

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
            host: process.env['SQL_HOST'],
            user: process.env['SQL_USER'],
            password: process.env['SQL_PASSWORD'],
            database: process.env['SQL_DB_NAME'],
            port: parsedPort && Number.isFinite(parsedPort) ? parsedPort : undefined,
            ssl: useSsl ? { rejectUnauthorized: false } : false,
            max: 10,
            connectionTimeoutMillis: 15000,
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
