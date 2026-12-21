import { prisma } from '../../../../config/database.js';
import { logger } from '../../../../config/logger.js';
import { isSystemFont } from '../../settings/system-font.js';

const THEME_MODES = new Set(['both', 'light', 'dark']);

async function getAppearance() {
  try {
    const rows = await prisma.system_settings.findMany({
      where: { key: { in: ['theme_mode', 'font_family'] } },
      select: { key: true, value: true },
      take: 2,
    });
    const mode = rows.find(row => row.key === 'theme_mode')?.value;
    const font = rows.find(row => row.key === 'font_family')?.value;
    return {
      themeMode: mode && THEME_MODES.has(mode) ? mode : 'both',
      fontFamily: isSystemFont(font) ? font : 'aptos',
    };
  } catch (err) {
    logger.error(`[public] appearance lookup failed: ${err instanceof Error ? err.message : String(err)}`);
    return { themeMode: 'both' };
  }
}

export class PublicService {
  async getPublicSystemInfo() {
    return {
      system: 'HRSystem Enterprise',
      version: '1.0.0',
      status: 'operational',
      ...await getAppearance(),
    };
  }
}

export const publicService = new PublicService();
