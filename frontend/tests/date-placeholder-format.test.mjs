import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const readSource = (relativePath) =>
  readFileSync(new URL(`../src/${relativePath}`, import.meta.url), 'utf8');

const datePickerSource = readSource('components/common/DatePickerDMY.tsx');
const datePlaceholderSource = readSource('components/common/datePlaceholders.ts');

const dateFieldSources = [
  'features/missions/components/filters/MissionDateRangeDropdown.tsx',
  'features/missions/components/create-mission/MissionInfoFields.tsx',
  'features/missions/components/create-mission/CreateMissionBasicInfoSection.tsx',
  'features/employees-hr/status-changes/components/filters/MovementsDateRangeFilter.tsx',
  'features/working-outside/components/working-outside/WorkingOutsideFormFields.tsx',
  'features/employees-hr/employees/components/add-employee/org/OrgContractInfoSection.tsx',
  'features/employees-hr/employees/components/profile/basic-info/ProfileHiringTermsFields.tsx',
  'features/it-assets-tools/it/components/modals/AssetModalFormFields.tsx',
  'features/leave-holidays/leave/components/form/LeaveDateRangeFields.tsx',
  'features/recruitment-onboarding/recruitment/components/candidate-detail/EvaluationCandidateOfferDetails.tsx',
  'features/employees-hr/employees/components/add-employee/personal/PersonalAchievementRow.tsx',
].map(readSource).join('\n');

test('shared date placeholders are generated from the current local date', () => {
  assert.match(datePlaceholderSource, /date\.getDate\(\)/);
  assert.match(datePlaceholderSource, /date\.getMonth\(\) \+ 1/);
  assert.match(datePlaceholderSource, /date\.getFullYear\(\)/);
  assert.match(datePickerSource, /placeholder = getCurrentDmyDatePlaceholder\(\)/);
  assert.doesNotMatch(datePickerSource, /placeholder = "DD\/MM\/YYYY"/);
});

test('date fields do not use instruction text as their placeholder', () => {
  assert.doesNotMatch(
    dateFieldSources,
    /placeholder=.*(?:DD\/MM\/YYYY|00\/00\/0000|0000-00-00|Select (?:Start|Due) Date|Purchase Date|e\.g\. YYYY-MM-DD|"YYYY"|"0000")/
  );
  assert.match(dateFieldSources, /getCurrentDmyDatePlaceholder\(\)/);
  assert.match(dateFieldSources, /getCurrentIsoDatePlaceholder\(\)/);
  assert.match(dateFieldSources, /getCurrentYearPlaceholder\(\)/);
});

test('empty DMY fields turn the current date into an editable template', () => {
  assert.match(datePickerSource, /const handleTextFocus/);
  assert.match(datePickerSource, /setText\(editableDate\)/);
  assert.match(datePickerSource, /input\.setSelectionRange\(0, 2\)/);
  assert.match(datePickerSource, /const handleTextClick/);
  assert.match(datePickerSource, /selectDatePart\(e\.currentTarget\)/);
  assert.match(datePickerSource, /iso && raw\.length === 10/);
  assert.match(datePickerSource, /usingCurrentDateTemplateRef\.current && !value/);
  assert.match(datePickerSource, /onFocus=\{handleTextFocus\}/);
  assert.match(datePickerSource, /onKeyDown=\{handleTextKeyDown\}/);
  assert.match(datePickerSource, /onBlur=\{handleTextBlur\}/);
});
