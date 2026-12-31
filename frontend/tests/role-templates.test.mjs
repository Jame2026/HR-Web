import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLE_TEMPLATES, applyRoleTemplate } from '../src/features/system-admin-audit/admin/constants/roleTemplates.ts';

const template = (name) => ROLE_TEMPLATES.find((entry) => entry.name === name);

test('only the Payroll template can reach payroll', () => {
  for (const entry of ROLE_TEMPLATES) {
    const payroll = [...entry.allowed_modules, ...entry.grants].some((key) => key.startsWith('payroll'));
    assert.equal(payroll, entry.name === 'Payroll', entry.name);
  }
});

test('no template grants settings, everything, or payroll approval', () => {
  for (const entry of ROLE_TEMPLATES) {
    for (const key of ['*', 'settings', 'payroll-approval']) assert.equal(entry.allowed_modules.includes(key), false, `${entry.name}: ${key}`);
  }
});

test('applying a template clears earlier switches and keeps the company', () => {
  const blank = { name: '', is_admin: false, payroll_view_all_employees: false, leave_manager_endorse: false };
  const form = { ...blank, is_admin: true, payroll_view_all_employees: true, branch_id: 'bu-a', branch_ids: ['bu-a'], work_location_id: null };
  const next = applyRoleTemplate(form, template('Department Manager'), blank);

  assert.equal(next.is_admin, false);
  assert.equal(next.payroll_view_all_employees, false);
  assert.equal(next.leave_manager_endorse, true);
  assert.equal(next.category, 'line_manager');
  assert.equal(next.branch_id, 'bu-a');
});
