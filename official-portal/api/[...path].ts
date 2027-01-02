// Single Vercel function for the complete API surface. Keep all endpoint logic
// in the shared Express app so Hobby deployments stay below the function limit.
export default async function handler(req: any, res: any) {
  try {
    // Vercel rewrites nested API paths through /api/me. Depending on the
    // runtime adapter, rewrite query parameters may be exposed on req.query
    // rather than remaining in req.url, so read both representations.
    if (typeof req.url === 'string') {
      const url = new URL(req.url, 'http://vercel.local');
      const queryPath = req.query?.__not3_path;
      const forwardedPath =
        url.searchParams.get('__not3_path') ??
        (typeof queryPath === 'string' ? queryPath : null);

      if (forwardedPath) {
        if (!/^\/(?:api\/|v1\/)[a-zA-Z0-9/_-]*$/.test(forwardedPath) && forwardedPath !== '/mcp' && !['/.well-known/oauth-authorization-server', '/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp', '/oauth/authorize', '/oauth/register', '/oauth/token', '/oauth/revoke'].includes(forwardedPath)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Invalid forwarded API path.' }));
          return;
        }

        url.searchParams.delete('__not3_path');
        const forwardedUrl = new URL(forwardedPath, 'http://vercel.local');
        for (const [key, value] of url.searchParams) {
          forwardedUrl.searchParams.append(key, value);
        }

        // Express uses url for route matching and originalUrl for request
        // metadata. Set both so the rewritten endpoint reaches its real route.
        req.url = forwardedUrl.pathname + forwardedUrl.search;
        req.originalUrl = req.url;
      } else if (req.url.startsWith('/api/v1/')) {
        req.url = req.url.slice(4);
        req.originalUrl = req.url;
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
