import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const readFrontend = (relativePath) =>
  readFileSync(new URL(`../src/${relativePath}`, import.meta.url), 'utf8');
const readBackend = (relativePath) =>
  readFileSync(new URL(`../../backend/${relativePath}`, import.meta.url), 'utf8');

const divisionsHookSource = readFrontend('features/organization/branches/hooks/useDivisions.ts');
const referenceRoutesSource = readBackend('modules/reference-tools/reference/routes/reference.routes.ts');
const organizationServiceSource = readBackend('modules/organization/services/organization-data.service.ts');
const organizationControllerSource = readBackend('modules/organization/controllers/organization-structure.controller.ts');
const smokeSource = readBackend('scripts/smoke-organization-divisions.ts');

test('division list refreshes bypass the browser HTTP cache', () => {
  assert.match(
    divisionsHookSource,
    /api\.get<Division\[]>\("\/reference\/divisions", \{ cache: "no-store" \}\)/
  );
  assert.match(referenceRoutesSource, /router\.get\('\/divisions', cacheResponse\(\{/);
  assert.match(referenceRoutesSource, /cdnTtlSeconds: 0/);
  assert.match(referenceRoutesSource, /staleWhileRevalidateSeconds: 0/);
  assert.match(referenceRoutesSource, /isPrivate: true/);
});

test('repeated deletes of an existing soft-deleted division are idempotent', () => {
  assert.match(organizationServiceSource, /options: \{ idempotent\?: boolean \} = \{\}/);
  assert.match(organizationServiceSource, /if \(alreadyExists\) return false/);
  assert.match(organizationControllerSource, /\{ idempotent: true \}/);
  assert.match(smokeSource, /repeated division deletion is idempotent/);
});
