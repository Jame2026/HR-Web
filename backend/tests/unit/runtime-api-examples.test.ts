import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { ZodType } from 'zod';
import * as auth from '../../modules/auth/validators/auth.validator.js';
import { StorageKeySchema, StorageUploadUrlSchema } from '../../modules/documents-storage/validators/storage.validator.js';
import { openApiDocument } from '../../docs/openapi.js';
import { runtimeApiTestCollection, runtimeRequestExamples, runtimeReadOperations } from '../../docs/runtime-api-examples.js';

const validators: Record<string, ZodType> = {
  'post /auth/login': auth.LoginSchema,
  'post /auth/refresh': auth.RefreshSessionSchema,
  'post /auth/logout': auth.LogoutSchema,
  'post /auth/forgot-password': auth.ForgotPasswordSchema,
  'post /auth/reset-password': auth.ResetPasswordSchema,
  'post /auth/password-reset/request': auth.PasswordResetRequestSchema,
  'post /auth/otp/send': auth.OtpSendSchema,
  'post /auth/otp/verify': auth.OtpVerifySchema,
  'patch /auth/me': auth.UpdateProfileSchema,
  'post /auth/change-password': auth.ChangePasswordSchema,
  'post /auth/update-password': auth.ChangePasswordSchema,
  'post /auth/webauthn/register': auth.WebAuthnSchema,
  'post /auth/webauthn/authenticate': auth.WebAuthnSchema,
  'post /auth/admin/invite': auth.InviteUserSchema,
  'post /auth/admin/phone-user': auth.CreatePhoneUserSchema,
  'post /auth/admin/roles': auth.ManageRoleSchema,
  'post /auth/admin/password-reset-requests': auth.ApprovePasswordResetSchema,
  'post /storage/upload-url': StorageUploadUrlSchema,
  'post /storage/download-url': StorageKeySchema,
  'post /storage/delete': StorageKeySchema,
};

test('JSON examples pass the actual authentication and storage validators', () => {
  for (const [key, validator] of Object.entries(validators)) {
    for (const [name, sample] of Object.entries(runtimeRequestExamples[key])) {
      const result = validator.safeParse(sample.value);
      assert.ok(result.success, `${key} (${name}): ${JSON.stringify(result.error)}`);
    }
  }
});

test('every auth, storage and Telegram route has an example or a no-body test entry', () => {
  const covered = new Set([...Object.keys(runtimeRequestExamples), ...runtimeReadOperations]);
  for (const [file, prefix] of [
    ['modules/auth/routes/auth.routes.ts', '/auth'],
    ['modules/auth/routes/admin-roles.routes.ts', '/auth/admin'],
    ['routes/documents/storage.routes.ts', '/storage'],
    ['modules/notifications/telegram/routes/telegram.routes.ts', '/notifications/telegram'],
  ]) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\('([^']+)'/g)) {
      const path = `${prefix}${match[2] === '/' ? '' : match[2]}`.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
      const key = `${match[1]} ${path}`;
      assert.ok(covered.has(key), `Missing test example: ${key}`);
      assert.ok(openApiDocument.paths[path]?.[match[1]], `Missing Swagger operation: ${key}`);
    }
  }
});

test('the exported JSON collection stays in sync with the Swagger examples', () => {
  const collection = JSON.parse(readFileSync(new URL('../../docs/runtime-api-test-examples.json', import.meta.url), 'utf8'));
  assert.deepEqual(collection, runtimeApiTestCollection);
});

test('Telegram webhook documents its secret header without Bearer authentication', () => {
  const operation = openApiDocument.paths['/notifications/telegram/webhook'].post as { security: unknown[]; parameters: Array<{ name: string; required: boolean }> };
  assert.deepEqual(operation.security, []);
  assert.ok(operation.parameters.some((parameter) => parameter.name === 'X-Telegram-Bot-Api-Secret-Token' && parameter.required));
});
