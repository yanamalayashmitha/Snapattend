import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

import apiRouter from './src/backend/api/index.js';
import { getAllowedHostSet } from './src/backend/core/security.js';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Respect X-Forwarded-* headers behind Cloud Run / reverse proxies
  app.set('trust proxy', 1);

  // Strict origin-checked CORS with credentials for /api (never wildcard '*')
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      try {
        const originHost = new URL(origin).host.toLowerCase();
        const allowedHosts = getAllowedHostSet(req);
        if (allowedHosts.has(originHost)) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Credentials', 'true');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
          res.setHeader('Vary', 'Origin');
        } else if (req.method === 'OPTIONS') {
          return res.sendStatus(403);
        }
      } catch {
        if (req.method === 'OPTIONS') {
          return res.sendStatus(403);
        }
      }
      if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
      }
    }
    next();
  });

  // Request body size limits expanded to support webcam base64 photo uploads
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // API routes mounted FIRST
  app.use('/api', apiRouter);

  // Serve static UI or mount Vite development middleware
  if (process.env.NODE_ENV !== 'production') {
    console.log('Running in Development mode. Mounting Vite middleware...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('Running in Production mode. Serving built static assets...');
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));

    // SPA Fallback: serve index.html for all other routes
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Attendance System server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server boot error:', err);
});
