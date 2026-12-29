import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const databaseUrl = process.env['DATABASE_URL']?.trim();
const sqlHost = process.env['SQL_HOST'];
const sqlDbName = process.env['SQL_DB_NAME'];
const user = process.env['SQL_ADMIN_USER'] || process.env['SQL_USER'];
const password = process.env['SQL_ADMIN_PASSWORD'] || process.env['SQL_PASSWORD'];
const sqlPort = Number.parseInt(process.env['SQL_PORT'] || '5432', 10);
const sqlSsl = process.env['SQL_SSL'] === 'true';

if (!databaseUrl && !(sqlHost && sqlDbName && user && password)) {
  throw new Error('Database configuration missing. Set DATABASE_URL or SQL_HOST, SQL_DB_NAME, SQL_USER and SQL_PASSWORD.');
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl
    ? { url: databaseUrl, ssl: { rejectUnauthorized: false } }
    : {
        host: sqlHost!,
        port: Number.isFinite(sqlPort) ? sqlPort : 5432,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: sqlSsl ? { rejectUnauthorized: false } : false,
      },
  verbose: true,
});
