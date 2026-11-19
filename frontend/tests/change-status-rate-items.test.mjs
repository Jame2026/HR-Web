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
  assert.match(fields, /item\.status === "active"/);
  assert.match(fields, /a\.display_order - b\.display_order/);
  assert.match(fields, /saved\?\.amount \?\? item\.default_amount \?\? 0/);
  assert.match(fields, /saved\?\.remark \?\? item\.remark \?\? ""/);
  assert.match(rateItemsSection, /\$ui\("Loading\.\.\."\)/);
  assert.match(rateItemsSection, /\$ui\("No active rate items"\)/);
});

test('create and edit forms merge setup items with saved values and submit current edits', () => {
  assert.match(createForm, /mergeRateItemSettings\(fields\.rateItemSettings, selectedEmployee\?\.rate_items \|\| \[\]\)/);
  assert.match(createForm, /rateItems: fields\.rateItems/);
  assert.match(editForm, /mergeRateItemSettings\(fields\.rateItemSettings, savedItems\)/);
  assert.match(editForm, /rateItems: fields\.rateItems/);
});

test('create movement payload saves rate items to history and employee profile', () => {
  assert.match(createSubmit, /rate_items: rateItems/);
  assert.match(payloadBuilder, /prev\.rate_items = employee\.rate_items \|\| \[\]/);
  assert.match(payloadBuilder, /next\.rate_items = form\.rate_items/);
  assert.match(payloadBuilder, /employeeUpdates\.rate_items = form\.rate_items/);
});

test('edit movement payload saves rate items while other workflows preserve them', () => {
  assert.match(editService, /rateItems\?: EmployeeRateItem\[\]/);
  assert.match(editService, /rate_items: payload\.rateItems \?\? movement\?\.new_values\?\.rate_items \?\? employee\.rate_items \?\? \[\]/);
  assert.match(editService, /if \(payload\.rateItems\) empUpdatePayload\.rate_items = payload\.rateItems/);
});
