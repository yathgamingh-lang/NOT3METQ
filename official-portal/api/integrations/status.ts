// Explicit Vercel route for the account integrations status endpoint.
 // Keeps this nested endpoint directly addressable instead of relying only on the catch-all API function.
 export default async function handler(req: any, res: any) {
   try {
     const { createApp } = await import('../../server.ts');
     const app = createApp();
     return app(req, res);
   } catch (error) {
     console.error('NOT3METQ integrations status bootstrap failed:', error);
     res.statusCode = 500;
     res.setHeader('Content-Type', 'application/json; charset=utf-8');
     res.end(JSON.stringify({ error: 'Integration status service failed to start. Check function runtime logs.' }));
   }
 }
