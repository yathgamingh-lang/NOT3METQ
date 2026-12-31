// Explicit nested Vercel function for the database-backed readiness probe.
// Vercel does not consistently route this nested path through the generic API catch-all.
import { createApp } from '../../server.ts';

export default async function handler(req: any, res: any) {
  try {
    return createApp()(req, res);
  } catch (error) {
    console.error('NOT3METQ readiness API bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ status: 'error', error: 'Readiness API startup failed.' }));
  }
}
