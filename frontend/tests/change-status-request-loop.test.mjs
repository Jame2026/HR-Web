import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = async path => (await readFile(new URL(path, import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
const [masterData, datePicker, dateFilter] = await Promise.all([
  read('../src/features/employees-hr/employees/components/change-status/useChangeStatusMasterData.ts'),
  read('../src/components/common/DatePickerDMY.tsx'),
  read('../src/features/employees-hr/status-changes/components/filters/MovementsDateRangeFilter.tsx'),
]);

test('date patterns escape slash for Unicode-aware HTML validation', () => {
  for (const source of [datePicker, dateFilter]) {
    assert.match(source, /pattern="\[0-9\\\/\]\*"/);
    assert.doesNotMatch(source, /pattern="\[0-9\/\]\*"/);
  }
  assert.doesNotThrow(() => new RegExp('[0-9\\/]*', 'v'));
});

test('reference requests do not rerun when branch prop identity changes', () => {
  assert.ok(masterData.includes('if (isOpen && branches.length > 0) setBuList(branches);\n  }, [isOpen, branches]);'));
  const fetchDependencies = '[isOpen, reloadBranches, reloadDivisions, reloadDepartments, reloadPositions, reloadEmployeeLevels, reloadWorkLocations]';
  assert.ok(masterData.includes(fetchDependencies));
  assert.ok(!fetchDependencies.includes('branches'));
});
