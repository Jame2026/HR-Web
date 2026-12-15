import { PrismaClient } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { isSecretSetting } from '../../settings/services/system-settings.service.js';
import { BUSINESS_DATA_EXPORT_MODELS, EXCLUDED_SECURITY_MODELS } from './business-data-export.registry.js';

interface ExportDelegate {
  findMany(args: { orderBy: Record<string, 'asc'>; skip: number; take: number }): Promise<unknown[]>;
}

const PAGE_SIZE = 1000;
const PRIMARY_KEYS: Record<string, string> = { leave_type_policies: 'type' };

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

function formatModelRows(model: string, rows: unknown[]): unknown[] {
  if (model !== 'system_settings') return rows;
  return redactSystemSettings(rows as { key: string; value: string | null }[]);
}

function* serializePage(rows: unknown[], hasPrecedingRows: boolean): Generator<string> {
  for (const [index, row] of rows.entries()) {
    if (hasPrecedingRows || index > 0) yield ',';
    yield stringifyExportValue(row);
  }
}

export class BusinessDataExportService {
  constructor(
    private readonly client: PrismaClient = prisma,
    private readonly models: readonly string[] = BUSINESS_DATA_EXPORT_MODELS,
  ) {}

  private resolveDelegate(model: string): ExportDelegate {
    const delegate = (this.client as unknown as Record<string, ExportDelegate>)[model];
    if (!delegate) throw new Error(`Export model is unavailable: ${model}`);
    return delegate;
  }

  private async *streamModel(model: string, delegate: ExportDelegate): AsyncGenerator<string> {
    const orderBy = { [PRIMARY_KEYS[model] ?? 'id']: 'asc' as const };
    yield `\n    ${JSON.stringify(model)}: [`;

    let hasWritten = false;
    for (let skip = 0; ; skip += PAGE_SIZE) {
      const rows = await delegate.findMany({ orderBy, skip, take: PAGE_SIZE });
      const exportRows = formatModelRows(model, rows);
      yield* serializePage(exportRows, hasWritten);
      if (exportRows.length > 0) hasWritten = true;
      if (rows.length < PAGE_SIZE) break;
    }

    yield ']';
  }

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
      const delegate = this.resolveDelegate(model);
      if (index > 0) yield ',';
      yield* this.streamModel(model, delegate);
    }

    yield '\n  }\n}\n';
  }
}

export const businessDataExportService = new BusinessDataExportService();
