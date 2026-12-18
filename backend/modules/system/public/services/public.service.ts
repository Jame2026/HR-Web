import { prisma } from '../../../../config/database.js';
import { logger } from '../../../../config/logger.js';

const THEME_MODES = new Set(['both', 'light', 'dark']);

async function getThemeMode() {
  try {
    const row = await prisma.system_settings.findUnique({ where: { key: 'theme_mode' }, select: { value: true } });
    return row?.value && THEME_MODES.has(row.value) ? row.value : 'both';
  } catch (err) {
    logger.error(`[public] theme_mode lookup failed: ${err instanceof Error ? err.message : String(err)}`);
    return 'both';
  }
}

export class PublicService {
  async getPublicSystemInfo() {
    return {
      system: 'HRSystem Enterprise',
      version: '1.0.0',
      status: 'operational',
      themeMode: await getThemeMode(),
    };
  }
}

export const publicService = new PublicService();
