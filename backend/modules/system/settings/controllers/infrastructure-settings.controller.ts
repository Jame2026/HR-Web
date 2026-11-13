import type { Request, Response } from 'express';
import { sendTestEmail, sendUserInviteEmail } from '../../../../services/smtp.service.js';
import { redisService } from '../../../../services/redis.service.js';
import { cacheService } from '../../../../services/cache.service.js';
import { infrastructureSettingsService } from '../services/infrastructure-settings.service.js';

const MASK = '********';
function maskRedisUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (url.password) url.password = MASK;
    return url.toString();
  } catch { return raw ? MASK : ''; }
}
function unmaskRedisUrl(sent: string, saved: string) {
  try {
    const url = new URL(sent);
    if (decodeURIComponent(url.password) !== MASK) return sent;
    url.password = new URL(saved).password;
    return url.toString();
  } catch { return sent; }
}
async function resolveRedisUrl(sent: unknown) {
  if (typeof sent !== 'string' || !sent) return '';
  const saved = (await infrastructureSettingsService.get('redis_url'))?.value || redisService.getActiveUrl() || '';
  return unmaskRedisUrl(sent, saved);
}
function errorMessage(error: unknown, fallback: string) { return (error as { message?: string })?.message || fallback; }

export const infrastructureSettingsController = {
  testSmtp: async (req: Request, res: Response) => {
    try {
      const recipient = req.body?.to || req.body?.email || req.user?.email;
      if (!recipient) return res.status(400).json({ message: 'Could not determine recipient email address. Please ensure your user has an email or provide one in the request.' });
      await sendTestEmail(recipient);
      return res.json({ ok: true, message: `Test email sent successfully to ${recipient}` });
    } catch (error) {
      console.error('[SMTP Test]', errorMessage(error, 'Failed to send test email.'));
      return res.status(500).json({ message: errorMessage(error, 'Failed to send test email.') });
    }
  },

  sendInvite: async (req: Request, res: Response) => {
    try {
      const { email, name, invite_link } = req.body;
      if (!email || !invite_link) return res.status(400).json({ message: 'Email and invite_link are required.' });
      await sendUserInviteEmail(email, name || email.split('@')[0], invite_link);
      return res.json({ ok: true, message: `Invitation email sent successfully to ${email}` });
    } catch (error) {
      console.error('[SMTP Invite]', errorMessage(error, 'Failed to send invitation email.'));
      return res.status(500).json({ message: errorMessage(error, 'Failed to send invitation email.') });
    }
  },

  cacheStatus: async (_req: Request, res: Response) => {
    try {
      const isLive = await redisService.ping();
      let latencyMs = 0;
      if (isLive) { const start = Date.now(); await redisService.get('__latency_check__'); latencyMs = Date.now() - start; }
      const setting = await infrastructureSettingsService.get('redis_cache_enabled');
      const enabled = setting ? (setting.value === 'true' || setting.value === '1') : cacheService.enabled;
      const redisProvider = process.env.REDIS_URL ? 'Cloud Redis' : 'Embedded Redis';
      return res.json({ ok: true, data: {
        enabled, connected: isLive,
        provider: process.env.REDIS_URL?.includes('upstash') ? 'Upstash Serverless Redis (AWS)' : redisProvider,
        latencyMs, l1CachedItems: cacheService.l1KeysCount, clusterPubSub: true,
        endpoint: process.env.REDIS_URL ? process.env.REDIS_URL.replace(/:\/\/.*@/, '://***@') : '127.0.0.1:6379',
      } });
    } catch (error) { return res.status(500).json({ ok: false, message: errorMessage(error, 'Failed to get cache status') }); }
  },

  toggleCache: async (req: Request, res: Response) => {
    try {
      const enabled = Boolean(req.body.enabled);
      cacheService.setEnabled(enabled);
      await infrastructureSettingsService.save('redis_cache_enabled', String(enabled), 'boolean');
      return res.json({ ok: true, message: `Global cache ${enabled ? 'enabled' : 'disabled'} successfully across all servers.`, enabled });
    } catch (error) { return res.status(500).json({ ok: false, message: errorMessage(error, 'Failed to toggle cache') }); }
  },

  clearCache: async (_req: Request, res: Response) => {
    try {
      cacheService.clear();
      return res.json({ ok: true, message: 'Global cache purged successfully across all cluster nodes.', clearedAt: new Date().toISOString() });
    } catch (error) { return res.status(500).json({ ok: false, message: errorMessage(error, 'Failed to clear cache') }); }
  },

  benchmarkCache: async (_req: Request, res: Response) => {
    try {
      if (!redisService.isAvailable) return res.status(400).json({ ok: false, message: 'Redis is not connected.' });
      const testKey = `benchmark:${Date.now()}`;
      const start = Date.now();
      await redisService.set(testKey, { test: true }, 5);
      await redisService.get(testKey);
      const latencyMs = Date.now() - start;
      await redisService.del(testKey);
      return res.json({ ok: true, latencyMs, message: `Cloud Redis roundtrip latency: ${latencyMs}ms` });
    } catch (error) { return res.status(500).json({ ok: false, message: errorMessage(error, 'Benchmark failed') }); }
  },

  getRedisConfig: async (_req: Request, res: Response) => {
    try {
      const [dbUrl, dbTls] = await Promise.all([infrastructureSettingsService.get('redis_url'), infrastructureSettingsService.get('redis_tls')]);
      const rawUrl = dbUrl?.value || redisService.getActiveUrl() || '';
      const isTls = dbTls ? dbTls.value === 'true' : (rawUrl.startsWith('rediss://') || process.env.REDIS_TLS === 'true');
      return res.json({ ok: true, data: { redisUrl: maskRedisUrl(rawUrl), isTls, isCustom: Boolean(dbUrl?.value) } });
    } catch (error) { return res.status(500).json({ ok: false, message: errorMessage(error, 'Failed to get cache config') }); }
  },

  testRedisConnection: async (req: Request, res: Response) => {
    try {
      const { isTls = true } = req.body;
      const redisUrl = await resolveRedisUrl(req.body?.redisUrl);
      if (!redisUrl) return res.status(400).json({ ok: false, message: 'Redis URL is required.' });
      const result = await redisService.testConnection(redisUrl, Boolean(isTls));
      if (result.ok) return res.json({ ok: true, latencyMs: result.latencyMs, message: `Successfully connected! Latency: ${result.latencyMs}ms` });
      return res.status(400).json({ ok: false, message: result.error || 'Connection failed' });
    } catch (error) { return res.status(500).json({ ok: false, message: errorMessage(error, 'Test failed') }); }
  },

  updateRedisConfig: async (req: Request, res: Response) => {
    try {
      const { isTls = true } = req.body;
      const tls = Boolean(isTls);
      const redisUrl = await resolveRedisUrl(req.body?.redisUrl);
      if (!redisUrl) return res.status(400).json({ ok: false, message: 'Redis URL is required.' });
      const testResult = await redisService.testConnection(redisUrl, tls);
      if (!testResult.ok) return res.status(400).json({ ok: false, message: `Could not connect to Redis: ${testResult.error}` });
      await infrastructureSettingsService.saveRedisConfig(redisUrl, tls);
      await redisService.reconfigure(redisUrl, tls);
      cacheService.initPubSub();
      return res.json({ ok: true, message: `Redis connection updated and connected live (${testResult.latencyMs}ms latency)!`, latencyMs: testResult.latencyMs });
    } catch (error) { return res.status(500).json({ ok: false, message: errorMessage(error, 'Failed to update Redis configuration') }); }
  },
};
