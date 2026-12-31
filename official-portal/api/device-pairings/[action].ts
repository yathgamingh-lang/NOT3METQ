// Explicit Vercel function for pairing approval and polling endpoints.
import { createApp } from '../../server.ts';

export default async function handler(req: any, res: any) {
  try {
    const originalUrl = typeof req.url === 'string' ? req.url : '/';
    if (!originalUrl.startsWith('/api/')) {
      const action = String(req.query?.action || '').toLowerCase();
      if (action !== 'approve' && action !== 'poll') {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Pairing endpoint not found.' }));
        return;
      }
      req.url = '/api/device-pairings/' + action + (originalUrl === '/' ? '' : originalUrl);
    }
    return createApp()(req, res);
  } catch (error) {
    console.error('NOT3METQ pairing action bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Pairing service could not start. Please retry shortly.' }));
  }
}
