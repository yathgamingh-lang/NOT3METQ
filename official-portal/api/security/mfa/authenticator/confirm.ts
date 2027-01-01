// Explicit Vercel function route for mfa/authenticator/confirm.ts.
// Delegates to the shared application router.
export default async function handler(req: any, res: any) {
  try {
    const { createApp } = await import('../../../../server.ts');
    const app = createApp();
    return app(req, res);
  } catch (error) {
    console.error('NOT3METQ MFA endpoint bootstrap failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Account security service failed to start. Check function runtime logs.' }));
  }
}
