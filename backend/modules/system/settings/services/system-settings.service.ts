import { prisma } from '../../../../config/database.js';
import { cacheService } from '../../../../services/cache.service.js';
import type { SystemSettingsUpdate } from '../validators/system-settings.validator.js';

const SECRET = /(pass(word)?|secret|token|api[_-]?key|private[_-]?key|redis_url)/i;
export const isSecretSetting = (key: string) => SECRET.test(key);

export class SystemSettingsService {
  list(keys: string[] | null) {
    return prisma.system_settings.findMany({
      where: keys ? { key: { in: keys.slice(0, 200) } } : {},
      orderBy: { key: 'asc' },
    });
  }

  async update(input: SystemSettingsUpdate, actorName: string, actorRole: string) {
    let written = 0;
    await prisma.$transaction(async (tx) => {
      for (const entry of input.entries) {
        const value = entry.value == null ? null : String(entry.value);
        // Empty secret values mean "keep the saved value"; secrets are never sent back to clients.
        if (isSecretSetting(entry.key) && !value) continue;
        await tx.system_settings.upsert({
          where: { key: entry.key },
          create: { key: entry.key, value, type: entry.type ?? null },
          update: { value, ...(entry.type ? { type: entry.type } : {}), updated_at: new Date() },
        });
        written += 1;
      }
    });
    try {
      await prisma.audit_logs.create({ data: {
        module: 'settings', action: 'updated', entity_type: 'system_setting', actor_name: actorName,
        actor_role: actorRole, description: `Updated settings: ${input.entries.map((entry) => entry.key).slice(0, 30).join(', ')}`,
      } });
    } catch { /* Audit is best effort and must not roll back saved settings. */ }
    cacheService.invalidatePrefix('shell:settings');
    return { written };
  }
}

export const systemSettingsService = new SystemSettingsService();
