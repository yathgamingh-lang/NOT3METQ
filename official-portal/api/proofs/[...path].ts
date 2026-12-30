// Explicit nested Proofs API route for Vercel.
export default async function handler(req: any, res: any) {
  try {
    const { createApp } = await import('../../server.ts');
    return createApp()(req, res);
  } catch (error) {
    console.error('NOT3METQ Proofs API bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Proofs API startup failed. Check function runtime logs.' }));
  }
}
