import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const base = '../src/features/leave-holidays/leave/components/form';
const [section, createForm, directForm, shell, header, actions, datesSection, employeeSection, attachmentSection, approversSection, autocomplete, dateRange, constants, entitlementStats] =
  await Promise.all([
    read(`${base}/LeaveFormSection.tsx`),
    read(`${base}/CreateLeaveForm.tsx`),
    read(`${base}/DirectCreateLeaveForm.tsx`),
    read(`${base}/LeaveFormShell.tsx`),
    read(`${base}/LeaveFormHeader.tsx`),
    read(`${base}/LeaveFormActions.tsx`),
    read(`${base}/LeaveFormDatesSection.tsx`),
    read(`${base}/LeaveFormEmployeeSection.tsx`),
    read(`${base}/LeaveFormAttachmentSection.tsx`),
    read(`${base}/LeaveFormApproversSection.tsx`),
    read(`${base}/LeaveEmployeeAutocomplete.tsx`),
    read(`${base}/LeaveDateRangeFields.tsx`),
    read('../src/features/leave-holidays/leave/constants.ts'),
    read(`${base}/useLeaveEntitlementStats.ts`),
  ]);

test('leave request forms use the change status full-page shell and header bar', () => {
  for (const source of [createForm, directForm]) {
    assert.match(source, /<LeaveFormShell/);
    assert.doesNotMatch(source, /sm:max-w-6xl/);
  }
  assert.match(shell, /createPortal\(modalContent, document\.body\)/);
  assert.match(shell, /left-0 right-0 bottom-0 z-20 bg-white/);
  assert.match(shell, /change-status-form fixed top-\[calc\(5rem\+env\(safe-area-inset-top,0px\)\)\] bottom-0 right-0 z-30/);
  assert.match(shell, /SIDEBAR_WIDTH\.collapsed : SIDEBAR_WIDTH\.expanded/);
  assert.match(shell, /min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white/);
  assert.match(shell, /<ScrollToTopButton scrollContainerRef=\{scrollRef\} position="absolute"/);
  assert.match(header, /border-b border-border bg-white px-6 py-2\.5 sm:px-8/);
  assert.match(header, /text-base font-bold tracking-tight text-foreground sm:text-lg/);
  assert.match(header, /rounded border border-input bg-muted px-3 py-1\.5 text-xs font-medium/);
});

test('leave form sections reuse the change status section card', () => {
  assert.match(section, /rounded-2xl border border-slate-200\/80 bg-white p-6 shadow-xs/);
  assert.match(section, /mb-5 flex flex-wrap items-center justify-between gap-2/);
  assert.match(section, /text-sm font-bold uppercase tracking-wider text-\[#0284c7\]/);
  for (const source of [employeeSection, datesSection, attachmentSection, approversSection]) {
    assert.match(source, /<LeaveFormSection/);
  }
});

test('leave form fields use the shared change status FieldRow and date picker', () => {
  for (const source of [datesSection, autocomplete, dateRange, attachmentSection]) {
    assert.match(source, /import \{ FieldRow \} from "@\/features\/employees-hr\/employees\/components\/change-status\/FieldRow"/);
    assert.match(source, /<FieldRow/);
  }
  assert.doesNotMatch(dateRange, /sm:w-36|sm:text-right|type="date"/);
  assert.match(dateRange, /import \{ DatePickerDMY \} from "@\/components\/common\/DatePickerDMY"/);
  assert.equal((dateRange.match(/<DatePickerDMY/g) || []).length, 2);
  assert.match(dateRange, /h-\[36px\] w-full cursor-pointer rounded-\[6px\]/);
});

test('leave form footer uses the shared change status buttons', () => {
  assert.match(actions, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
  assert.match(actions, /<Button\s+type="submit"\s+size="lg"[\s\S]*min-w-\[12\.5rem\] px-6 text-sm font-semibold shadow-sm/);
  assert.match(actions, /variant="outline"\s+size="lg"[\s\S]*min-w-\[12\.5rem\]/);
  assert.doesNotMatch(actions, /rounded-lg text-xs shadow-2xs/);
});

test('leave type starts with a required placeholder and balances require both selections', () => {
  assert.match(constants, /leave_type: ""/);
  assert.match(datesSection, /<select\s+required/);
  assert.match(datesSection, /<option value="" disabled>\{\$ui\("Select Leave Type"\)\}<\/option>/);
  // Balances sit under the selected employee, not in the leave-type section.
  assert.match(employeeSection, /\{currentStats && leaveTypeLabel && \(\s*<LeaveFormTypeBalances/);
  assert.doesNotMatch(datesSection, /LeaveFormTypeBalances/);
  assert.match(entitlementStats, /!activeEmpId \|\| !formData\.leave_type/);
});

test('leave fields show placeholders instead of auto-selected values', () => {
  assert.doesNotMatch(datesSection, /getLeaveTypeSlug\(activeLeaveTypes\[0\]\)/);
  assert.match(datesSection, /formData\.leave_type \? "text-foreground" : "text-muted-foreground"/);
  assert.doesNotMatch(dateRange, /placeholder="DD\/MM\/YYYY"/);
  assert.doesNotMatch(dateRange, /prefillTodayOnFocus=\{false\}/);
});

test('leave period starts on a placeholder option', async () => {
  const periodFields = await read(`${base}/AnnualLeavePeriodFields.tsx`);
  assert.match(periodFields, /formData\.annual_period \|\| ""/);
  assert.match(periodFields, /<select required value=\{period\}/);
  assert.match(periodFields, /<option value="" disabled>\{\$ui\("Select leave period"\)\}<\/option>/);
});

const leaveTypeBase = '../src/features/leave-holidays/leave/components/settings';
const [leaveTypeForm, leaveTypeInfo, leaveTypeCondition, leaveTypeContracts, fieldRow] = await Promise.all([
  read(`${leaveTypeBase}/LeaveTypeForm.tsx`),
  read(`${leaveTypeBase}/LeaveTypeInfoSection.tsx`),
  read(`${leaveTypeBase}/LeaveTypeConditionSection.tsx`),
  read(`${leaveTypeBase}/LeaveTypeContractRulesSection.tsx`),
  read('../src/features/employees-hr/employees/components/change-status/FieldRow.tsx'),
]);

test('leave type editor uses the change status full-page shell and footer buttons', () => {
  assert.match(leaveTypeForm, /<LeaveFormShell[\s\S]*title=\{initialData \? "Edit Leave Type" : "Create Leave Type"\}/);
  assert.match(shell, /<LeaveFormHeader title=\{title\} titleId=\{titleId\}/);
  assert.match(header, /const title = titleProp \?\?/);
  assert.match(leaveTypeForm, /type="submit"[\s\S]*min-w-\[12\.5rem\] px-6 text-sm font-semibold shadow-sm/);
  assert.match(leaveTypeForm, /variant="outline"[\s\S]*min-w-\[12\.5rem\] bg-muted/);
});

test('leave type sections reuse change status cards, field rows, and control sizing', () => {
  for (const source of [leaveTypeInfo, leaveTypeCondition, leaveTypeContracts]) {
    assert.match(source, /<LeaveFormSection/);
    assert.match(source, /<FieldRow/);
    assert.match(source, /h-\[36px\]/);
    assert.doesNotMatch(source, /sm:text-right/);
  }
  assert.match(leaveTypeInfo, /space-y-\[14px\]/);
  assert.match(leaveTypeContracts, /headerExtra=\{\(/);
  assert.match(leaveTypeContracts, /flex min-w-0 flex-col gap-2 sm:flex-row/);
});

test('leave type inputs have programmatic labels and preserve their submitted fields', () => {
  assert.match(fieldRow, /htmlFor\?: string/);
  assert.match(fieldRow, /<label htmlFor=\{htmlFor\}/);
  for (const id of ['leave-type-code', 'leave-type-name', 'leave-type-rate']) {
    assert.match(leaveTypeInfo, new RegExp(`htmlFor="${id}"`));
    assert.match(leaveTypeInfo, new RegExp(`id="${id}"`));
  }
  for (const field of ['period_type: periodType', 'allow_compensatory: allowCompensatory', 'is_unpaid: isUnpaid', 'eligible_for: eligibleFor', 'excluded_contract_types: excludedContractTypes', 'request_in_advance: requestInAdvance', 'require_attachment: requireAttachment']) {
    assert.match(leaveTypeForm, new RegExp(field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(leaveTypeContracts, /setExcludedContractTypes\(\(prev\) => \[\.\.\.prev, selectedContract\]\)/);
  assert.match(leaveTypeContracts, /prev\.filter\(\(c\) => c !== name\)/);
});
