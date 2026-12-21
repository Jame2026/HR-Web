import { isRequestAccessSetting } from '../../../approval-flows/services/request-access.js';
import { prisma } from '../../../../config/database.js';
import { cacheService } from '../../../../services/cache.service.js';
import type { SystemSettingsUpdate } from '../validators/system-settings.validator.js';
import { ForbiddenError } from '../../../../utils/http-error.js';

const SECRET = /(pass(word)?|secret|token|api[_-]?key|private[_-]?key|redis_url)/i;
export const isSecretSetting = (key: string) => SECRET.test(key);
const RESTRICTED = /(?:^(tg_chat_|smtp_|redis_)|_chat_id$)/i;
export const isRestrictedSetting = (key: string) => isSecretSetting(key) || isRequestAccessSetting(key) || RESTRICTED.test(key);
const isAssetSetting = (key: string) => /^it_asset_/i.test(key);
const RESERVED = /^(tg_chat_|redis_)/i;

export class SystemSettingsService {
  list(keys: string[] | null) {
    return prisma.system_settings.findMany({
      where: keys ? { key: { in: keys.slice(0, 200) } } : {},
      orderBy: { key: 'asc' },
    }).then(rows => rows.filter(row => !isAssetSetting(row.key) && !isRequestAccessSetting(row.key)));
  }

  async update(input: SystemSettingsUpdate, actorName: string, actorRole: string) {
    const reserved = input.entries.find((entry) => isAssetSetting(entry.key) || isRequestAccessSetting(entry.key) || RESERVED.test(entry.key));
    if (reserved) throw new ForbiddenError(`The ${reserved.key} setting is managed by the system and cannot be changed here`);
    const latestByKey = new Map(input.entries.map((entry) => [entry.key, entry]));
    const entries = [...latestByKey.values()].filter((entry) => !(isSecretSetting(entry.key) && entry.value === ''));
    const now = new Date();
    await prisma.$transaction(entries.map((entry) => {
      const value = entry.value == null ? null : String(entry.value);
      return prisma.system_settings.upsert({
        where: { key: entry.key },
        create: { key: entry.key, value, type: entry.type ?? null },
        update: { value, ...(entry.type ? { type: entry.type } : {}), updated_at: now },
      });
    }));
    const written = entries.length;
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
