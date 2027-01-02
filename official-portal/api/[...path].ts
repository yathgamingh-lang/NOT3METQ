// Single Vercel function for the complete API surface. Keep all endpoint logic
// in the shared Express app so Hobby deployments stay below the function limit.
export default async function handler(req: any, res: any) {
  try {
    // Explicit Vercel rewrites route nested API paths through /api/me because
    // the deployed catch-all function only matches one path segment.
    if (typeof req.url === 'string') {
      const url = new URL(req.url, 'http://vercel.local');
      const forwardedPath = url.searchParams.get('__not3_path');
      if (forwardedPath && /^\/(?:api\/|v1\/)[a-zA-Z0-9/_-]*$/.test(forwardedPath)) {
        url.searchParams.delete('__not3_path');
        req.url = forwardedPath + (url.searchParams.size ? '?' + url.searchParams.toString() : '');
      } else if (req.url.startsWith('/api/v1/')) {
        req.url = req.url.slice(4);
      }
    }
    const { createApp } = await import('../server.ts');
    return createApp()(req, res);
  } catch (error) {
    console.error('NOT3METQ API bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'API startup failed. Check function runtime logs.' }));
  }
}
