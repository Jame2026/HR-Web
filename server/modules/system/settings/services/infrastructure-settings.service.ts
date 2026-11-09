import { prisma } from '../../../../config/database.js';

export class InfrastructureSettingsService {
  get(key: string) { return prisma.system_settings.findFirst({ where: { key } }); }

  save(key: string, value: string, type?: string) {
    return prisma.system_settings.upsert({
      where: { key },
      create: { key, value, ...(type ? { type } : {}) },
      update: { value, updated_at: new Date() },
    });
  }

  async saveRedisConfig(url: string, tls: boolean) {
    await prisma.$transaction([
      prisma.system_settings.upsert({ where: { key: 'redis_url' }, create: { key: 'redis_url', value: url, type: 'string' }, update: { value: url, updated_at: new Date() } }),
      prisma.system_settings.upsert({ where: { key: 'redis_tls' }, create: { key: 'redis_tls', value: String(tls), type: 'boolean' }, update: { value: String(tls), updated_at: new Date() } }),
    ]);
  }
}

export const infrastructureSettingsService = new InfrastructureSettingsService();
