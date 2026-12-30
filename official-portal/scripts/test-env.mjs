// Security/API tests do not connect to PostgreSQL; provide a syntactically valid placeholder only when no test DB is configured.
if (!process.env.DATABASE_URL && !process.env.SQL_HOST) {
  process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:5432/not3metq_test';
}
