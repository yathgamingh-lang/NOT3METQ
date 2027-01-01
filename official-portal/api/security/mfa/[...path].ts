// Explicit nested Vercel route for every MFA endpoint. Delegates to the shared
// Express router so deep paths such as /login/verify resolve consistently.
export default async function handler(req: any, res: any) {
  try {
    const { createApp } = await import('../../../server.ts');
    const app = createApp();
    return app(req, res);
  } catch (error) {
    console.error('NOT3METQ MFA route bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Account security service failed to start. Check function runtime logs.' }));
  }
}
