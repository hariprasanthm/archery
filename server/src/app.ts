import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { config, SERVER_ROOT } from './config.js';
import { errorHandler } from './lib/errors.js';
import { requireAuth } from './lib/auth.js';
import authRoutes from './routes/auth.js';
import meRoutes from './routes/me.js';
import { learn, quiz } from './routes/learn.js';
import { challenges, practice, simulator } from './routes/activity.js';
import { achievements, leaderboard, notifications } from './routes/community.js';
import { mentor, rules } from './routes/rules.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          workerSrc: ["'self'"],
          // only safe when the site is actually served over HTTPS; on a plain-HTTP LAN address it breaks asset loading
          upgradeInsecureRequests: config.httpsOnly ? [] : null,
        },
      },
      strictTransportSecurity: config.httpsOnly,
    }),
  );
  app.use(cors({ origin: config.clientOrigin, credentials: false }));
  app.use(express.json({ limit: '200kb' }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: config.isTest ? 10_000 : 300, standardHeaders: 'draft-7', legacyHeaders: false }));

  app.get('/api/health', (_req, res) => { res.json({ ok: true, time: new Date().toISOString() }); });
  app.use('/api/auth', authRoutes);

  const api = express.Router();
  api.use(requireAuth);
  api.use('/me', meRoutes);
  api.use('/learn', learn);
  api.use('/quiz', quiz);
  api.use('/challenges', challenges);
  api.use('/simulator', simulator);
  api.use('/practice', practice);
  api.use('/achievements', achievements);
  api.use('/leaderboard', leaderboard);
  api.use('/notifications', notifications);
  api.use('/rules', rules);
  api.use('/mentor', mentor);
  app.use('/api', api);
  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Not found' }); });

  // serve the built PWA in production (single-origin deployment)
  const dist = path.resolve(SERVER_ROOT, '../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (p.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache'); } }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
