import assert from 'node:assert/strict';
import test from 'node:test';
import { Prisma, PrismaClient } from '@prisma/client';
import { BUSINESS_DATA_EXPORT_MODELS, EXCLUDED_SECURITY_MODELS } from '../../modules/system/data-export/services/business-data-export.registry.js';
import { BusinessDataExportService } from '../../modules/system/data-export/services/business-data-export.service.js';

test('every public model is explicitly included or excluded from business exports', () => {
  const publicModels = Prisma.dmmf.datamodel.models
    .filter((model) => model.schema === 'public')
    .map((model) => model.name)
    .sort();
  const registeredModels = [...BUSINESS_DATA_EXPORT_MODELS, ...EXCLUDED_SECURITY_MODELS].sort();

  assert.deepEqual(registeredModels, publicModels);
  assert.equal(new Set(registeredModels).size, registeredModels.length);
});

test('business export streams valid JSON with safe IDs and redacted settings', async () => {
  const exportedAt = new Date('2026-01-02T03:04:05.000Z');
  const client = {
    employees: {
      findMany: async () => [{ id: 'employee-1', sequence: BigInt('9007199254740993'), join_date: new Date('2025-12-01T00:00:00.000Z') }],
    },
    system_settings: {
      findMany: async () => [
        { id: BigInt(1), key: 'company_name', value: 'Example Ltd' },
        { id: BigInt(2), key: 'smtp_password', value: 'stored-secret' },
        { id: BigInt(3), key: 'telegram_bot_token', value: null },
      ],
    },
  } as unknown as PrismaClient;
  const service = new BusinessDataExportService(client, ['employees', 'system_settings']);
  let output = '';

  for await (const chunk of service.streamJson(exportedAt)) output += chunk;

  const result = JSON.parse(output);
  assert.equal(result.metadata.formatVersion, 1);
  assert.equal(result.metadata.exportedAt, exportedAt.toISOString());
  assert.equal(result.metadata.tableCount, 2);
  assert.equal(result.metadata.includesSoftDeleted, true);
  assert.deepEqual(result.metadata.excludedSecurityTables, EXCLUDED_SECURITY_MODELS);
  assert.equal(result.data.employees[0].sequence, '9007199254740993');
  assert.equal(result.data.employees[0].join_date, '2025-12-01T00:00:00.000Z');
  assert.equal(result.data.system_settings[0].id, '1');
  assert.equal(result.data.system_settings[0].value, 'Example Ltd');
  assert.equal(result.data.system_settings[1].value, '[REDACTED]');
  assert.equal(result.data.system_settings[2].value, null);
  assert.equal(output.includes('stored-secret'), false);
});
