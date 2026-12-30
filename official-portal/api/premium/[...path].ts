// Explicit nested API route for Premium endpoints on Vercel.
export default async function handler(req: any, res: any) {
  try {
    const { createApp } = await import('../../server.ts');
    const app = createApp();
    return app(req, res);
  } catch (error) {
    console.error('NOT3METQ Premium API bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Premium API startup failed. Check function runtime logs.' }));
  }
}
