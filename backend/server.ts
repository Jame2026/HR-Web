import { createApp } from './app.js';
import { prisma } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { biometricService } from './modules/attendance/integrations/biometric/biometric.service.js';
import { startEmbeddedRedis, stopEmbeddedRedis } from './services/embedded-redis.service.js';
import { redisService } from './services/redis.service.js';
import { cacheService } from './services/cache.service.js';
import { telegramAttendanceReminderService } from './modules/attendance/services/telegram-attendance-reminder.service.js';
import { startMovementApplicationWorker } from './modules/employee-relations/services/movement-application.worker.js';
import { autoCheckoutService } from './modules/attendance/services/auto-checkout.service.js';

const PORT = env.PORT;
const app = createApp();

let server: any = null;
let watchdogInterval: NodeJS.Timeout | null = null;
let telegramReminderInterval: NodeJS.Timeout | null = null;
let telegramReminderRunning = false;
let stopMovementWorker: (() => Promise<void>) | undefined;
let autoCheckoutInterval: NodeJS.Timeout | null = null;
let autoCheckoutRunning = false;

async function bootstrap() {
  // 1. Ensure Redis Server is active & connected (with zero-error fallback)
  try {
    const embeddedStarted = await startEmbeddedRedis(6379);
    const hasRedisConfigured = Boolean(process.env.REDIS_URL || process.env.REDIS_HOST);

    // Check if admin previously configured custom Redis URL in database
    const dbRedisSetting = await prisma.system_settings.findFirst({ where: { key: 'redis_url' } });
    if (dbRedisSetting?.value) {
      const dbTlsSetting = await prisma.system_settings.findFirst({ where: { key: 'redis_tls' } });
      const isTls = dbTlsSetting ? dbTlsSetting.value === 'true' : true;
      await redisService.reconfigure(dbRedisSetting.value, isTls);
      cacheService.initPubSub();
      logger.info('✅ [Redis Boot] Connected to custom Redis URL configured via Admin UI');
    } else if (embeddedStarted || hasRedisConfigured) {
      await redisService.connect();
      cacheService.initPubSub();
    } else {
      logger.info('[Redis Boot] No Redis configured (REDIS_URL unset); operating in L1 In-Memory caching mode.');
    }
  } catch (redisErr: any) {
    logger.warn(`[Redis Boot] Initialized with fallback: ${redisErr?.message || redisErr}`);
  }

  // 2. Start HTTP Server
  server = app.listen(PORT, () => {
    logger.info(`[HRMS Backend Server] running on http://localhost:${PORT}`);
    logger.info(`[Health check] http://localhost:${PORT}/health`);
    logger.info(`[API v1 Base] http://localhost:${PORT}/api/v1`);
    logger.info(`[ZKTeco ADMS Endpoint] http://localhost:${PORT}/iclock/cdata`);
  });

  const runTelegramReminders = async () => {
    if (telegramReminderRunning) return;
    telegramReminderRunning = true;
    try { await telegramAttendanceReminderService.run(); }
    catch (err) { logger.error('[Telegram attendance reminders] Scheduled run failed:', err); }
    finally { telegramReminderRunning = false; }
  };
  telegramReminderInterval = setInterval(() => { void runTelegramReminders(); }, 60 * 1000);
  setTimeout(() => { void runTelegramReminders(); }, 15 * 1000);
  stopMovementWorker = startMovementApplicationWorker();

  // 3. Biometric Device Offline Watchdog (Runs every 5 minutes)
  const WATCHDOG_INTERVAL_MS = 5 * 60 * 1000;
  watchdogInterval = setInterval(() => {
    biometricService.checkBiometricDeviceHealth().catch((err) => {
      logger.error('[ZKTeco Watchdog] Error in scheduled run:', err);
    });
  }, WATCHDOG_INTERVAL_MS);

  // Initial health check after 10s boot
  setTimeout(() => {
    biometricService.checkBiometricDeviceHealth().catch((err) => {
      logger.error('[ZKTeco Watchdog] Error in initial run:', err);
    });
  }, 10000);

  // 4. Automatic Attendance Check-Out Background Worker (Runs every 1 minute)
  const runAutoCheckout = async () => {
    if (autoCheckoutRunning) return;
    autoCheckoutRunning = true;
    try {
      await autoCheckoutService.run();
    } catch (err) {
      logger.error('[Auto-Checkout Worker] Error in scheduled run:', err);
    } finally {
      autoCheckoutRunning = false;
    }
  };
  autoCheckoutInterval = setInterval(() => { void runAutoCheckout(); }, 60 * 1000);
  setTimeout(() => { void runAutoCheckout(); }, 20 * 1000);
}

// Graceful Shutdown
async function shutdown(signal: string) {
  logger.info(`\nReceived ${signal}. Closing server gracefully...`);
  if (watchdogInterval) clearInterval(watchdogInterval);
  if (telegramReminderInterval) clearInterval(telegramReminderInterval);
  if (autoCheckoutInterval) clearInterval(autoCheckoutInterval);
  await stopMovementWorker?.();
  if (server) {
    server.close(async () => {
      await redisService.disconnect();
      await stopEmbeddedRedis();
      await prisma.$disconnect();
      logger.info('[Prisma & Redis] Database connections closed.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

try {
  await bootstrap();
} catch (err) {
  logger.error('[Bootstrap] Fatal startup error:', err);
  process.exit(1);
}
