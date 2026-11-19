import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const infoSection = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusInfoSection.tsx');
const fields = read('../src/features/employees-hr/employees/components/change-status/useChangeStatusFields.ts');
const createForm = read('../src/features/employees-hr/employees/components/change-status/useChangeStatusForm.ts');
const editForm = read('../src/features/employees-hr/employees/components/overview/movements/useEditMovementForm.ts');
const createSubmit = read('../src/features/employees-hr/employees/components/change-status/changeStatusSubmit.ts');
const editService = read('../src/features/employees-hr/employees/components/overview/movements/editMovementService.ts');
const payloadBuilder = read('../src/features/employees-hr/status-changes/services/movementPayloadBuilder.ts');
const rateItemsSection = read('../src/features/employees-hr/employees/components/add-employee/comp-tab/CompRateItemsSection.tsx');
const rateItemSettings = read('../src/features/employees-hr/employees/settings/rateItemSettings.ts');

test('Rate Item Info renders immediately after Contract Info with editable state', () => {
  const contractIndex = infoSection.indexOf('<ChangeStatusContractFields');
  const rateItemsIndex = infoSection.indexOf('<CompRateItemsSection');
  assert.ok(contractIndex >= 0 && rateItemsIndex > contractIndex);
  assert.match(infoSection, /rateItems=\{rateItems\}/);
  assert.match(infoSection, /loading=\{rateItemsLoading\}/);
  assert.match(infoSection, /updated\[idx\] = \{ \.\.\.updated\[idx\], \[field\]: value \}/);
  assert.match(infoSection, /setRateItems\(updated\)/);
});

test('Change Status loads ordered active setup items instead of hardcoded defaults', () => {
  assert.match(fields, /useEmployeeRateItems\(isOpen\)/);
  assert.doesNotMatch(fields, /DEFAULT_PAYROLL_RATE_ITEMS|defaultRateItems/);
  assert.match(rateItemSettings, /item\.status === "active"/);
  assert.match(rateItemSettings, /a\.display_order - b\.display_order/);
  assert.match(rateItemSettings, /saved\?\.amount \?\? item\.default_amount \?\? 0/);
  assert.match(rateItemSettings, /saved\?\.remark \?\? item\.remark \?\? ""/);
  assert.match(rateItemsSection, /\$ui\("Loading\.\.\."\)/);
  assert.match(rateItemsSection, /\$ui\("No active rate items"\)/);
});

test('create and edit forms merge setup items with saved values and submit current edits', () => {
  assert.match(createForm, /mergeRateItemSettings\(fields\.rateItemSettings, selectedEmployee\?\.rate_items \|\| \[\]\)/);
  assert.match(createForm, /rateItems: fields\.rateItems/);
  assert.match(editForm, /mergeRateItemSettings\((?:fields\.)?rateItemSettings/);
  assert.match(editForm, /rateItems: fields\.rateItems/);
});

test('create movement payload saves rate items to history and employee profile', () => {
  assert.match(createSubmit, /rate_items: value\("rateItems", params\.rateItems\)|rate_items: rateItems/);
  assert.match(payloadBuilder, /put\("rate_items", form\.rate_items\)/);
});

test('edit movement payload saves rate items while other workflows preserve them', () => {
  assert.match(editService, /rateItems\?: EmployeeRateItem\[\]/);
  assert.match(editService, /rate_items: value\("rateItems"\)|rate_items: payload\.rateItems/);
});

test('change status detail takes amounts from the record snapshot and names from setup', () => {
  const detail = read('../src/features/employees-hr/status-changes/components/ViewEmployeeChangeStatusDetail.tsx');
  const table = read('../src/features/employees-hr/status-changes/components/detail/DetailContractAndRateItems.tsx');
  assert.match(detail, /useMergedRateItems\(Array\.isArray\(values\.rate_items\) \? values\.rate_items : \[\]\)/);
  assert.doesNotMatch(detail, /DEFAULT_PAYROLL_RATE_ITEMS/);
  assert.doesNotMatch(detail, /\(emp as any\)\?\.rate_items/);
  assert.doesNotMatch(detail, /emp\?\.rate_items/);
  assert.match(detail, /rateItems=\{rateItems\}/);
  assert.match(table, /\$ui\("No rate items recorded"\)/);
  assert.match(table, /colSpan=\{4\}/);
});

test('employee profile, add-employee form and setup merge share one rate item source', () => {
  const profile = read('../src/features/employees-hr/employees/components/profile/payroll/PayrollRateItemSection.tsx');
  const addTab = read('../src/features/employees-hr/employees/components/add-employee/AddEmployeeCompTab.tsx');
  const merged = read('../src/features/employees-hr/employees/settings/useMergedRateItems.ts');
  const hook = read('../src/features/employees-hr/employees/settings/useEmployeeRateItems.ts');

  for (const source of [profile, addTab]) {
    assert.match(source, /useMergedRateItems\(/);
    assert.doesNotMatch(source, /DEFAULT_RATE_ITEMS|DEFAULT_PAYROLL_RATE_ITEMS/);
  }
  assert.match(profile, /No rate items recorded/);
  assert.match(merged, /useEmployeeRateItems\(true, \{ silent: true \}\)/);
  assert.match(merged, /mergeRateItemSettings/);
  assert.match(hook, /silent/);
  // Setup names, order and remarks drive the table, and only setup items are rendered: a stale
  // saved name (for example before a rename) must never appear as a second row.
  assert.doesNotMatch(rateItemSettings, /merged\.push\(\.\.\.savedByName\.values\(\)\)/);
  assert.doesNotMatch(rateItemSettings, /savedByName\.delete/);
});

test('clicking the Effective Date field selects today so it can be edited by segment', () => {
  const orgFields = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusOrgFields.tsx');
  const picker = read('../src/components/common/DatePickerDMY.tsx');
  // Opt-in only: the picker commits the templated date when the caller asks for it.
  assert.match(picker, /commitPrefillOnFocus = false/);
  assert.match(picker, /if \(commitPrefillOnFocus\) \{/);
  assert.match(picker, /const iso = dmyToIso\(editableDate\);\s*\n\s*if \(iso\) onChange\(iso\);/);
  // Other date fields keep the non-committing template behaviour.
  assert.match(picker, /usingCurrentDateTemplateRef\.current = true;/);
  assert.match(orgFields, /commitPrefillOnFocus$/m);
  assert.doesNotMatch(orgFields, /prefillTodayOnFocus=\{false\}/);
});
