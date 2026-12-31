// Explicit Vercel function for AI Premium admin reviews.
// Keep the request flowing through the shared Express app so authentication,
// admin authorization, validation, transactions and audit logging stay central.
export default async function handler(req: any, res: any) {
  try {
    const { createApp } = await import('../../../../server.ts');
    return createApp()(req, res);
  } catch (error) {
    console.error('NOT3METQ Premium review API bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Premium review API startup failed. Check function runtime logs.' }));
  }
}
