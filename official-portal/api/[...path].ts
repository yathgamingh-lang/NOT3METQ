// Lazy-load the Express application so bootstrap failures are visible in runtime
// logs instead of surfacing as an opaque Vercel FUNCTION_INVOCATION_FAILED.
export default async function handler(req: any, res: any) {
  try {
    const { createApp } = await import('../server.ts');
    const app = createApp();
    return app(req, res);
  } catch (error) {
    console.error('NOT3METQ API bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'API startup failed. Check function runtime logs.' }));
  }
}
