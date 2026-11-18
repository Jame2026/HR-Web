import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [summary, modal] = await Promise.all([
  read('../src/features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSummary.tsx'),
  read('../src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx'),
]);

test('Change Status shows the summary only after an employee is selected', () => {
  assert.match(modal, /import \{ ChangeStatusEmployeeSummary \}/);
  assert.match(modal, /\{form\.selectedEmployee && <ChangeStatusEmployeeSummary employee=\{form\.selectedEmployee\} \/>\}/);
});

test('selected employee summary displays the reference identity and organization fields', () => {
  for (const label of ['Employee Code', 'Position', 'Division', 'Department', 'Business Unit', 'Supervisor', 'Head of Department', 'Site', 'Joining Date', 'Employee Type']) {
    assert.match(summary, new RegExp(`\\$ui\\("${label}"\\)`));
  }
  assert.match(summary, /employee\.employee_code \|\| employee\.employee_id \|\| employee\.biometric_user_id/);
  assert.match(summary, /employee\.line_manager \|\| employee\.reports_to/);
  assert.match(summary, /formatDMY\(employee\.join_date \|\| employee\.start_date\)/);
});

test('selected employee summary includes avatar, employment status, and responsive columns', () => {
  assert.match(summary, /employee\.avatar_url/);
  assert.match(summary, /<DefaultAvatarSvg/);
  assert.match(summary, /getStatusMeta\(employee\.status \|\| "active"\)/);
  assert.match(summary, /grid-cols-1 gap-x-5 gap-y-2\.5 sm:grid-cols-2 lg:grid-cols-3/);
  assert.match(summary, /<dd className="text-sm font-semibold/);
  assert.match(summary, /<dt className="mt-1 text-xs/);
  assert.match(summary, /rounded-full/);
});
