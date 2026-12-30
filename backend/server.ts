import { createApp } from './app.js';
import { prisma } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { biometricService } from './modules/attendance/integrations/biometric/biometric.service.js';
import { telegramAttendanceReminderService } from './modules/attendance/services/telegram-attendance-reminder.service.js';
import { startMovementApplicationWorker } from './modules/employee-relations/services/movement-application.worker.js';
import { autoCheckoutService } from './modules/attendance/services/auto-checkout.service.js';
import { expireMigrations } from './modules/attendance/integrations/biometric/migration-lifecycle.service.js';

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
  // 1. Start HTTP Server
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
    expireMigrations().catch((err) => {
      logger.error('[ZKTeco Watchdog] Migration expiry failed:', err);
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
      await prisma.$disconnect();
      logger.info('[Prisma] Database connections closed.');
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
