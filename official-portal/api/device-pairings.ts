// Explicit Vercel function for the pairing-code creation endpoint.
// Keep this route separate from the catch-all Express adapter so Vercel's
// file-based routing always resolves POST /api/device-pairings correctly.
import { createApp } from '../server.ts';

export default async function handler(req: any, res: any) {
  try {
    const originalUrl = typeof req.url === 'string' ? req.url : '/';
    if (!originalUrl.startsWith('/api/')) {
      req.url = '/api/device-pairings' + (originalUrl === '/' ? '' : originalUrl);
    }
    return createApp()(req, res);
  } catch (error) {
    console.error('NOT3METQ pairing-create bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Pairing service could not start. Please retry shortly.' }));
  }
}
