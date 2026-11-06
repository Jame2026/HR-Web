import { jest, afterAll } from '@jest/globals';
import { randomBytes } from 'node:crypto';

export function configureEnvironment(databaseUrl) {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = databaseUrl;
  process.env.DIRECT_URL = databaseUrl;
  process.env.AUTH_JWT_SECRET = randomBytes(32).toString('hex');
  // Keep local .env integration credentials out of the test process.
  for (const key of ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'VITE_PUBLIC_SUPABASE_ANON_KEY', 'REDIS_URL', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET']) process.env[key] = '';
  process.env.SUPABASE_URL = 'http://127.0.0.1:1';
  process.env.WEB_ROOT = '__jest_no_frontend__';
}

export async function createTestApp() {
  // Keep real rate-limit behavior, but own the intervals created on import.
  const intervals = [];
  const realSetInterval = globalThis.setInterval;
  const spy = jest.spyOn(globalThis, 'setInterval').mockImplementation((...args) => {
    const timer = realSetInterval(...args);
    intervals.push(timer);
    return timer;
  });
  afterAll(() => {
    for (const timer of intervals) clearInterval(timer);
    spy.mockRestore();
  });
  jest.unstable_mockModule('../../../../config/logger.js', () => ({
    logger: Object.fromEntries(['info', 'warn', 'error', 'debug'].map(name => [name, jest.fn()])),
  }));
  const { createApp } = await import('../../../../app.js');
  return createApp();
}
