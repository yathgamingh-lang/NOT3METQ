// Single Vercel function for the complete API surface. Keep all endpoint logic
// in the shared Express app so Hobby deployments stay below the function limit.
export default async function handler(req: any, res: any) {
  try {
    // Vercel rewrites the public /v1/* gateway under /api so it can share this
    // catch-all function; restore the Express route before dispatch.
    if (typeof req.url === 'string' && req.url.startsWith('/api/v1/')) {
      req.url = req.url.slice(4);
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
