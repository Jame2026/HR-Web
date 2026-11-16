import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [selfService, employeeGrid, profileHeader] = await Promise.all([
  read('../src/features/self-service/components/ProfileBanner.tsx'),
  read('../src/features/employees-hr/employees/components/EmployeesGridView.tsx'),
  read('../src/features/employees-hr/employees/components/profile/ProfileHeader.tsx'),
]);

test('employee summary avatars use a circular 50 percent radius', () => {
  assert.match(selfService, /h-12 w-12[^\n]*rounded-full/);
  assert.match(employeeGrid, /w-12 h-12 rounded-full/);
});

test('employee profile avatar and loading overlay remain circular', () => {
  assert.equal((profileHeader.match(/w-28 h-28 rounded-full/g) || []).length, 2);
  assert.match(profileHeader, /absolute inset-0 bg-black\/40 rounded-full/);
  assert.doesNotMatch(profileHeader, /w-28 h-28 rounded-2xl/);
});
