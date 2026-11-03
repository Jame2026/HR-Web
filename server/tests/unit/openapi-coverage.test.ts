import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { openApiDocument } from '../../docs/openapi.js';

const routers: Record<string, string> = {
  'health.routes.ts': '/health', 'public.routes.ts': '/public', 'auth.routes.ts': '/auth',
  'reference.routes.ts': '/reference', 'employee.routes.ts': '/employees',
  'tasks.routes.ts': '/tasks',
  'employee-fields.routes.ts': '/employees',
  'employee-rate-items.routes.ts': '/employees',
  'organization.routes.ts': '/organization',
  'organization/positions.routes.ts': '/organization',
  'organization/departments.routes.ts': '/organization',
  'organization/divisions.routes.ts': '/organization',
  'organization/employee-types.routes.ts': '/organization',
  'organization/employee-levels.routes.ts': '/organization',
  'organization/contract-types.routes.ts': '/organization',
  'organization/unity-apps.routes.ts': '/organization',
  'organization/branches.routes.ts': '/organization',
  'organization-work-sites.routes.ts': '/organization',
  'attendance.routes.ts': '/attendance', 'leave.routes.ts': '/leaves',
  'holidays.routes.ts': '/holidays', 'storage.routes.ts': '/storage',
  'telegram.routes.ts': '/notifications/telegram', 'notifications.routes.ts': '/notifications',
  'dashboard.routes.ts': '/dashboard', 'recruitment.routes.ts': '/recruitment', 'shifts.routes.ts': '/reference/managed-shifts', 'schedule-templates.routes.ts': '/attendance', 'leave-requests.routes.ts': '/leaves', 'leave-settings.routes.ts': '/reference', 'employee-mutations.routes.ts': '/employees', 'admin-roles.routes.ts': '/auth/admin', 'audit.routes.ts': '/audit-logs', 'recycle-bin.routes.ts': '/recycle-bin', 'terminal.routes.ts': '/terminal', 'missions.routes.ts': '/missions', 'working-outside.routes.ts': '/working-outside', 'training-room.routes.ts': '/hr', 'system-settings.routes.ts': '/settings/system', 'onboarding.routes.ts': '/onboarding', 'biometric.routes.ts': '/iclock', 'settings.routes.ts': '/settings',
};

test('OpenAPI includes each explicitly registered API route and method', () => {
  const missing: string[] = [];
  for (const [file, prefix] of Object.entries(routers)) {
    const source = readFileSync(fileURLToPath(new URL(`../../routes/${file}`, import.meta.url)), 'utf8');
    const routePattern = /\b(?:router|settingsRouter|publicRoutes)\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g;
    for (const match of source.matchAll(routePattern)) {
      const method = match[1];
      const path = (prefix + (match[2] === '/' ? '' : match[2])).replace(/:([A-Za-z0-9_]+)/g, '{$1}');
      if (!openApiDocument.paths[path]?.[method]) missing.push(`${method.toUpperCase()} ${path}`);
    }
  }
  assert.deepEqual(missing, []);
});

// Included at module initialization before the test callback executes.
routers['organization-configuration.routes.ts'] = '/organization';
