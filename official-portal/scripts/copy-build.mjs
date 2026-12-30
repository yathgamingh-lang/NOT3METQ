import { cp, mkdir, rm } from 'node:fs/promises';

// Keep dist/ for the existing Render start script and mirror the Vite build into
// public/ so Vercel can serve static assets from its CDN.
await rm('public', { recursive: true, force: true });
await mkdir('public', { recursive: true });
await cp('dist', 'public', { recursive: true });
