import { Suspense } from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading NOT3METQ...</div>}>
    <App />
  </Suspense>,
);
