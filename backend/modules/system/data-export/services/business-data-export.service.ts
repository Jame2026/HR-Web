import { PrismaClient } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { isSecretSetting } from '../../settings/services/system-settings.service.js';
import { BUSINESS_DATA_EXPORT_MODELS, EXCLUDED_SECURITY_MODELS } from './business-data-export.registry.js';

interface ExportDelegate {
  findMany(): Promise<unknown[]>;
}

export function stringifyExportValue(value: unknown): string {
  return JSON.stringify(value, (_key, candidate) =>
    typeof candidate === 'bigint' ? candidate.toString() : candidate
  );
}

export function redactSystemSettings<T extends { key: string; value: string | null }>(rows: T[]): T[] {
  return rows.map((row) => ({
    ...row,
    value: row.value !== null && isSecretSetting(row.key) ? '[REDACTED]' : row.value,
  }));
}

export class BusinessDataExportService {
  constructor(
    private readonly client: PrismaClient = prisma,
    private readonly models: readonly string[] = BUSINESS_DATA_EXPORT_MODELS,
  ) {}

  async *streamJson(exportedAt = new Date()): AsyncGenerator<string> {
    const metadata = {
      formatVersion: 1,
      exportedAt,
      tableCount: this.models.length,
      includesSoftDeleted: true,
      excludedSecurityTables: EXCLUDED_SECURITY_MODELS,
    };

    yield `{\n  "metadata": ${stringifyExportValue(metadata)},\n  "data": {`;

    for (const [index, model] of this.models.entries()) {
      const delegate = (this.client as unknown as Record<string, ExportDelegate>)[model];
      if (!delegate) throw new Error(`Export model is unavailable: ${model}`);
      const rows = await delegate.findMany();
      const exportRows = model === 'system_settings'
        ? redactSystemSettings(rows as { key: string; value: string | null }[])
        : rows;
      yield `${index === 0 ? '' : ','}\n    ${JSON.stringify(model)}: ${stringifyExportValue(exportRows)}`;
    }

    yield '\n  }\n}\n';
  }
}

export const businessDataExportService = new BusinessDataExportService();
