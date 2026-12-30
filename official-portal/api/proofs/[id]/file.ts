// Exact Vercel route for private proof-file GET/DELETE requests.
export default async function handler(req: any, res: any) {
  try {
    const { createApp } = await import('../../../server.ts');
    return createApp()(req, res);
  } catch (error) {
    console.error('NOT3METQ proof-file API bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Proof-file API startup failed. Check function runtime logs.' }));
  }
}
