import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');
export const DATA_DIR = path.join(SERVER_ROOT, '.data');

const env = process.env;
const isProd = env.NODE_ENV === 'production';

if (isProd && (!env.JWT_SECRET || env.JWT_SECRET.startsWith('change-me'))) {
  throw new Error('JWT_SECRET must be set to a strong secret in production');
}

export const config = {
  isProd,
  isTest: env.NODE_ENV === 'test' || !!env.VITEST,
  port: Number(env.PORT ?? 4000),
  /** set when served over HTTPS (behind TLS): enables HSTS and upgrade-insecure-requests. Leave off for plain-HTTP LAN use. */
  httpsOnly: env.HTTPS_ONLY === 'true',
  mongoUri: env.MONGODB_URI || '',
  jwtSecret: env.JWT_SECRET || 'dev-insecure-secret',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  clientOrigin: (env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  ai: {
    provider: (env.AI_PROVIDER || 'local') as 'anthropic' | 'local',
    model: env.AI_MODEL || 'claude-opus-5-5',
    hasKey: !!env.ANTHROPIC_API_KEY,
  },
  sync: {
    enabled: (env.SYNC_ENABLED ?? 'true') === 'true',
    cron: env.SYNC_CRON || '15 3 * * *',
  },
  vapid: {
    publicKey: env.VAPID_PUBLIC_KEY || '',
    privateKey: env.VAPID_PRIVATE_KEY || '',
    subject: env.VAPID_SUBJECT || 'mailto:admin@example.com',
  },
  adminEmails: (env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
};
