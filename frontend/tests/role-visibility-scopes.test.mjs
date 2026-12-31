import assert from 'node:assert/strict';
import test from 'node:test';
import { VISIBILITY_SCOPES, scopeLevel, withScopeLevel } from '../src/features/system-admin-audit/admin/constants/visibilityScopes.ts';
import { ROLE_TEMPLATES } from '../src/features/system-admin-audit/admin/constants/roleTemplates.ts';

test('each level round-trips through the two switches', () => {
  for (const level of ['none', 'own', 'all']) assert.equal(scopeLevel(withScopeLevel({}, 'leave', level), 'leave'), level);
});

test('"all" includes the own business unit, and "none" clears both', () => {
  assert.deepEqual(withScopeLevel({}, 'attendance', 'all'), { attendance_view_own_branch: true, attendance_view_all_employees: true });
  assert.deepEqual(withScopeLevel({ attendance_view_all_employees: true }, 'attendance', 'none'), {
    attendance_view_own_branch: false, attendance_view_all_employees: false,
  });
});

test('a stored role with only "all" still reads as all', () => {
  assert.equal(scopeLevel({ leave_view_all_employees: true }, 'leave'), 'all');
});

test('templates that see all records also see their own business unit', () => {
  for (const template of ROLE_TEMPLATES) {
    for (const { module } of VISIBILITY_SCOPES) {
      if (!template.grants.includes(`${module}_view_all_employees`)) continue;
      assert.ok(template.grants.includes(`${module}_view_own_branch`), `${template.name}: ${module}`);
    }
  }
});
