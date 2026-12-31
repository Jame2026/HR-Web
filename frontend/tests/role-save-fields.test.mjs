import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const admin = '../src/features/system-admin-audit/admin';
const schema = read('../../backend/prisma/schema.prisma');
const roleModel = schema.slice(schema.indexOf('model app_roles {'), schema.indexOf('}', schema.indexOf('model app_roles {')));
const switches = [...read(`${admin}/constants/scopeOverrides.ts`).matchAll(/group: "(?:action|visibility)" as const, key: "(\w+)"/g)].map((match) => match[1]);

// The server rejects the whole save when one field is not a column.
test('every permission switch is stored by the server', () => {
  assert.ok(switches.length > 20);
  for (const key of switches) assert.match(roleModel, new RegExp(`^\\s+${key}\\s`, 'm'), key);
});

test('the role save sends no server-managed field and never retries with fewer fields', () => {
  const helpers = read(`${admin}/hooks/roleMutationHelpers.ts`);
  assert.doesNotMatch(helpers, /updated_at|created_at|stripUnsupportedColumns/);
});
