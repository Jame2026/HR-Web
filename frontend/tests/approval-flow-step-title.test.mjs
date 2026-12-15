import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { URL } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';

const approvalFlowsDir = new URL('../src/features/system-admin-audit/approval-flows/', import.meta.url);

/** Loads approval-flows/api.ts and the local files it re-exports, with a fake API client that records calls. */
function loadApiModule(calls = []) {
  const apiClient = {
    api: {
      get: async () => [],
      post: async (url, data) => { calls.push({ method: 'POST', url, data }); return {}; },
      put: async (url, data) => { calls.push({ method: 'PUT', url, data }); return {}; },
      delete: async () => ({}),
    },
  };
  const loaded = new Map();
  const load = (file) => {
    if (loaded.has(file)) return loaded.get(file);
    const module = { exports: {} };
    loaded.set(file, module.exports);
    const sandbox = {
      module,
      exports: module.exports,
      require(name) {
        if (name === '@/shared/lib/apiClient') return apiClient;
        if (name.startsWith('./')) return load(`${name.slice(2)}.ts`);
        throw Error(`Unexpected dependency: ${name}`);
      },
    };
    const source = fs.readFileSync(new URL(file, approvalFlowsDir), 'utf8');
    vm.runInNewContext(
      // Match tsconfig.app.json: an ES5 target turns `[...new Set(x)]` into an empty array.
      ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
      sandbox,
    );
    loaded.set(file, module.exports);
    return module.exports;
  };
  return load('api.ts');
}

const khmer = (text) => ({ 'Approved by': 'អនុម័តដោយ', 'Notified to': 'ជូនដំណឹងទៅ' }[text] || text);
const english = (text) => text;

test('loads default Flow title automatically when empty or undefined across stage modes', () => {
  const { resolveReviewerTitleInput } = loadApiModule();
  assert.equal(resolveReviewerTitleInput(undefined, 'AND', english), 'Approved by');
  assert.equal(resolveReviewerTitleInput('', 'OR', english), 'Approved by');
  assert.equal(resolveReviewerTitleInput(undefined, 'CC', english), 'Notified to');
  assert.equal(resolveReviewerTitleInput(undefined, 'AND', khmer), 'អនុម័តដោយ');
  assert.equal(resolveReviewerTitleInput('Approved by', 'AND', khmer), 'អនុម័តដោយ');
  assert.equal(resolveReviewerTitleInput('Finance Check', 'AND', khmer), 'Finance Check');
});

test('updates default Flow title on stage condition change while keeping custom titles intact', () => {
  const { titleForStepModeChange } = loadApiModule();
  assert.equal(titleForStepModeChange('Approved by', 'AND', 'CC', english), 'Notified to');
  assert.equal(titleForStepModeChange('Notified to', 'CC', 'OR', english), 'Approved by');
  assert.equal(titleForStepModeChange('', 'AND', 'CC', english), 'Notified to');
  assert.equal(titleForStepModeChange('Approved by', 'AND', 'OR', english), 'Approved by');
  assert.equal(titleForStepModeChange('Checked by HR', 'AND', 'CC', english), 'Checked by HR');
  assert.equal(titleForStepModeChange('អនុម័តដោយ', 'AND', 'CC', khmer), 'ជូនដំណឹងទៅ');
});

test('normalizes untouched localized default titles back to canonical keys on save', () => {
  const { normalizeReviewerTitle } = loadApiModule();
  assert.equal(normalizeReviewerTitle('Approved by', 'AND', english), 'Approved by');
  assert.equal(normalizeReviewerTitle('អនុម័តដោយ', 'AND', khmer), 'Approved by');
  assert.equal(normalizeReviewerTitle('ជូនដំណឹងទៅ', 'CC', khmer), 'Notified to');
  assert.equal(normalizeReviewerTitle('  Reviewed by Finance  ', 'AND', khmer), 'Reviewed by Finance');
  assert.equal(normalizeReviewerTitle('   ', 'AND', english), undefined);
});

test('no longer offers or sends the deprecated Approval Condition scope', async () => {
  const calls = [];
  const { approvalApi, assignmentScopeLabels } = loadApiModule(calls);
  assert.equal(assignmentScopeLabels.approval_conditions, undefined);
  const options = await approvalApi.loadScopeOptions();
  assert.equal(options.approval_conditions, undefined);
  await approvalApi.saveAssignment({
    flow_id: '11111111-1111-4111-8111-111111111111', module: 'time_request', priority: 100, is_active: true,
    business_units: [], sites: [], departments: [], positions: [], employee_types: [], approval_conditions: ['OR'],
  });
  assert.equal(calls.length, 1);
  assert.equal('approval_conditions' in calls[0].data, false);
});

test('expands OR stage groups into Step 1, Step 2, ... rows while preserving underlying stageNumber', () => {
  const { expandApprovalDisplaySteps } = loadApiModule();
  const rows = JSON.parse(JSON.stringify(expandApprovalDisplaySteps([
    { number: 1, mode: 'OR', reviewers: ['Chea Tiengchanvathna', 'Chey Tola'], groups: [['Chea Tiengchanvathna'], ['Chey Tola']] },
    { number: 3, mode: 'CC', reviewers: ['Thorng Dararithy'], groups: [['Thorng Dararithy']] },
  ])));
  assert.deepEqual(rows, [
    { step: 1, stageNumber: 1, mode: 'OR', reviewers: ['Chea Tiengchanvathna'] },
    { step: 2, stageNumber: 1, mode: 'OR', reviewers: ['Chey Tola'] },
    { step: 3, stageNumber: 3, mode: 'CC', reviewers: ['Thorng Dararithy'] },
  ]);

  const fallbackOr = JSON.parse(JSON.stringify(expandApprovalDisplaySteps([
    { number: 1, mode: 'OR', reviewers: ['Chea Tiengchanvathna', 'Chey Tola'] },
  ])));
  assert.deepEqual(fallbackOr, [
    { step: 1, stageNumber: 1, mode: 'OR', reviewers: ['Chea Tiengchanvathna'] },
    { step: 2, stageNumber: 1, mode: 'OR', reviewers: ['Chey Tola'] },
  ]);

  const andFlow = JSON.parse(JSON.stringify(expandApprovalDisplaySteps([
    { number: 1, mode: 'AND', reviewers: ['Chea Tiengchanvathna'], groups: [['Chea Tiengchanvathna']] },
    { number: 2, mode: 'AND', reviewers: ['Chey Tola'], groups: [['Chey Tola']] },
    { number: 3, mode: 'CC', reviewers: ['Thorng Dararithy'], groups: [['Thorng Dararithy']] },
  ])));
  assert.deepEqual(andFlow, [
    { step: 1, stageNumber: 1, mode: 'AND', reviewers: ['Chea Tiengchanvathna'] },
    { step: 2, stageNumber: 2, mode: 'AND', reviewers: ['Chey Tola'] },
    { step: 3, stageNumber: 3, mode: 'CC', reviewers: ['Thorng Dararithy'] },
  ]);
});
