import { createApp } from '../server.ts';

// Route all /api/* requests through the existing Express API in a Vercel Function.
const app = createApp();
export default app;
