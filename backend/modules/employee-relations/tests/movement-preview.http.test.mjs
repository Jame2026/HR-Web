import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Prisma } from '@prisma/client';

// Unit tests deliberately use the relations suite's .http.test.mjs matcher.
// No app, sessions, tokens, environment secrets, or database connections are used.
const unexpected = [];
const delegates = {};
const prisma = new Proxy({}, {
  get(_target, model) {
    if (!delegates[model]) delegates[model] = new Proxy({}, {
      get(target, method) {
        if (!target[method]) target[method] = jest.fn(() => {
          unexpected.push(`${String(model)}.${String(method)}`);
          throw new Error('Unexpected database operation');
        });
        return target[method];
      },
    });
    return delegates[model];
  },
});
// Explicitly trap transaction/raw SQL entry points as well as delegate writes.
for (const method of ['$transaction', '$executeRaw', '$executeRawUnsafe', '$queryRaw', '$queryRawUnsafe']) {
  delegates[method] = jest.fn(() => { unexpected.push(method); throw new Error('Unexpected raw operation'); });
}
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const cacheWrite = jest.fn(() => { throw new Error('Preview must not touch cache'); });
jest.unstable_mockModule('../../../services/cache.service.js', () => ({ cacheService: new Proxy({}, { get: () => cacheWrite }) }));
const { previewMovementCorrections } = await import('../services/movement-correction-preview.service.js');
const { MOVEMENT_FIELDS } = await import('../policies/movement-patch-policy.js');
const { PAYROLL_FIELDS } = await import('../../employees/policies/employee-update-policy.js');

const id = number => `00000000-0000-4000-8000-${number.toString(16).padStart(12, '0')}`;
const employeeId = id(1), branchId = id(2), otherBranch = id(3), actorId = id(4);
const req = { user: { id: actorId, employeeId, branchId } };
let employee, rows, role, references;
const project = (row, select) => row && Object.fromEntries(Object.keys(select).filter(key => select[key]).map(key => [key, row[key] ?? null]));
function movement(before, after, extra = {}) {
  return {
    id: id(100 + rows.length), employee_id: employeeId, effective_date: new Date('2026-11-01'),
    created_at: new Date('2026-11-01T01:00:00Z'), deleted_at: null, branch_id: branchId,
    movement_type: 'Promotion', previous_values: before, new_values: after, application_status: null, ...extra,
  };
}
const preview = () => previewMovementCorrections(req, employeeId);
const difference = (result, field) => result.differences.find(item => item.field === field);

beforeEach(() => {
  jest.clearAllMocks(); unexpected.length = 0;
  jest.useFakeTimers().setSystemTime(new Date('2026-11-01T17:05:00Z')); // Nov 2 in Cambodia.
  rows = []; references = [];
  employee = {
    id: employeeId, branch_id: branchId, deleted_at: null, position: 'Assistant', department: 'Sales',
    basic_salary: new Prisma.Decimal('100'), contract_rate: new Prisma.Decimal('100'),
    rate_items: [{ name: 'Sensitive pay', amount: 2718 }], reports_to: null, line_manager: 'Before',
    default_work_location_id: null, site: 'Before', bu_full_name: 'Before', head_of_department: 'Before',
    head_of_department_id: null, contract_end_date: new Date('2026-12-01'), contract_remark: 'Before',
    email: 'private@example.invalid', bank_accounts: [{ account: 'never disclose' }],
  };
  role = { branch_id: branchId, is_admin: false, allowed_modules: ['employees', 'payroll'] };
  prisma.user_role_assignments.findFirst.mockImplementation(async () => ({ app_roles: role }));
  prisma.employees.findFirst.mockImplementation(async ({ where, select }) => {
    const row = [employee, ...references].find(row => row && row.id === where.id && row.deleted_at == null
      && (!Object.hasOwn(where, 'branch_id') || row.branch_id === where.branch_id));
    return project(row || null, select);
  });
  // Return unsorted/unfiltered fixtures so both the SQL contract and the defensive eligibility check are tested.
  prisma.employee_movements.findMany.mockImplementation(async () => rows);
  prisma.branches.findFirst.mockImplementation(async ({ where, select }) => project(references.find(row => row.id === where.id && row.deleted_at == null) || null, select));
  prisma.work_locations.findFirst.mockImplementation(async ({ where, select }) => project(references.find(row => row.id === where.id && row.branch_id === where.branch_id && row.deleted_at == null) || null, select));
});
afterEach(() => {
  expect(unexpected).toEqual([]);
  expect(cacheWrite).not.toHaveBeenCalled();
  jest.useRealTimers();
});

describe('read-only movement correction evidence', () => {
  test('compares field deltas rather than the latest full snapshot and never changes Join dates', async () => {
    rows.push(movement({}, { position: 'Assistant', join_date: '2020-01-01', start_date: '2020-02-01' }, { movement_type: 'Join', effective_date: new Date('2020-01-01') }));
    rows.push(movement({ position: 'Assistant' }, { position: 'Lead' }));
    rows.push(movement({ position: 'Assistant', department: 'Sales' }, { position: 'Assistant', department: 'HR', join_date: '2030-01-01' }, { effective_date: new Date('2026-11-02') }));
    const original = JSON.stringify({ employee, rows });
    const result = await preview();
    expect(result).toMatchObject({ employee_id: employeeId, readOnly: true });
    expect(result.differences.map(item => item.field)).toEqual(['department', 'position']);
    expect(difference(result, 'position')).toMatchObject({ current: 'Assistant', proposed: 'Lead', source_movement_id: rows[1].id, uncertainty_reasons: ['incomplete_history'] });
    expect(difference(result, 'department').proposed).toBe('HR');
    expect(JSON.stringify({ employee, rows })).toBe(original);
    expect(JSON.stringify(result)).not.toMatch(/private@example|bank_accounts|join_date|start_date|previous_values|new_values|application_status|authorized_by/);
  });

  test('orders by effective date, creation time, then ID, independent of input ordering', async () => {
    employee.position = 'Lead';
    const first = movement({ position: 'Assistant' }, { position: 'Officer' }, { id: id(102), effective_date: new Date('2026-10-01') });
    const second = movement({ position: 'Officer' }, { position: 'Senior' }, { id: id(101), created_at: new Date('2026-11-01T00:00:00Z') });
    const third = movement({ position: 'Senior' }, { position: 'Lead' }, { id: id(103) });
    const last = movement({ position: 'Lead' }, { position: 'Director' }, { id: id(104) });
    rows.push(last, third, first, second);
    const result = await preview();
    expect(result.differences).toEqual([{
      field: 'position', current: 'Lead', proposed: 'Director', source_movement_id: last.id,
      effective_date: '2026-11-01', uncertainty_reasons: [],
    }]);
    expect(prisma.employee_movements.findMany.mock.calls[0][0].orderBy).toEqual([{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }]);
  });

  test('includes Cambodia today, excludes future/deleted/other employee rows and uses narrow selects', async () => {
    rows.push(movement({ position: 'Assistant' }, { position: 'Today' }, { effective_date: new Date('2026-11-02') }));
    rows.push(movement({ position: 'Today' }, { position: 'Future secret' }, { effective_date: new Date('2026-11-03') }));
    rows.push(movement({ position: 'Today' }, { position: 'Deleted secret' }, { deleted_at: new Date() }));
    rows.push(movement({}, { position: 'Another employee secret' }, { employee_id: id(99) }));
    const result = await preview();
    expect(result.differences).toHaveLength(1);
    expect(difference(result, 'position').proposed).toBe('Today');
    const query = prisma.employee_movements.findMany.mock.calls[0][0];
    expect(query.where).toEqual({ employee_id: employeeId, deleted_at: null, effective_date: { lte: new Date('2026-11-02') } });
    expect(query.select).not.toHaveProperty('remarks');
    expect(query.select).not.toHaveProperty('employee_delta');
    const currentQuery = prisma.employees.findFirst.mock.calls[1][0];
    expect(Object.keys(currentQuery.select).every(key => MOVEMENT_FIELDS.has(key))).toBe(true);
    expect(currentQuery.where).toEqual({ id: employeeId, deleted_at: null, branch_id: branchId });
  });

  test('reports incomplete history when only future records exist without proposing them', async () => {
    rows.push(movement({}, { position: 'Future' }, { effective_date: new Date('2026-11-03') }));
    expect(await preview()).toEqual({ employee_id: employeeId, readOnly: true, differences: [], uncertainty_reasons: ['incomplete_history'] });
  });

  test('does not propose reverting to an original Join snapshot', async () => {
    rows.push(movement({}, { position: 'Original', salary: 1 }, { movement_type: 'Join' }));
    expect((await preview()).differences).toEqual([]);
  });

  test('flags missing baselines without classifying or applying legacy records', async () => {
    rows.push(movement({}, { position: 'Lead' }));
    const result = await preview();
    expect(difference(result, 'position').uncertainty_reasons).toEqual(['incomplete_history', 'missing_previous_value']);
    expect(rows[0].application_status).toBeNull();
    expect(rows[0]).not.toHaveProperty('applied_at');
    expect(employee.position).toBe('Assistant');
  });

  test('flags possible manual edits when current is neither the expected before nor after', async () => {
    employee.position = 'Manual change';
    rows.push(movement({ position: 'Assistant' }, { position: 'Lead' }));
    expect(difference(await preview(), 'position').uncertainty_reasons).toEqual(['current_value_unexpected']);
  });

  test('flags discontinuous history instead of confidently overwriting from the last snapshot', async () => {
    rows.push(movement({ position: 'Assistant' }, { position: 'Officer' }));
    rows.push(movement({ position: 'Unrecorded value' }, { position: 'Lead' }));
    expect(difference(await preview(), 'position').uncertainty_reasons).toEqual(['current_value_unexpected', 'incomplete_history']);
  });

  test('detects contradictory aliases even if the preferred alias matches current', async () => {
    rows.push(movement({ position: 'Officer' }, { position: 'Assistant', designation: 'Contradictory' }));
    expect(difference(await preview(), 'position').uncertainty_reasons).toContain('contradictory_aliases');
  });

  test('normalizes numeric aliases, decimals, dates, explicit null, zero and empty rate items', async () => {
    rows.push(movement(
      { basic_salary: '100', contract_rate: 100, contract_end_date: '2026-12-01', contract_remark: 'Before', rate_items: employee.rate_items },
      { basic_salary: 0, salary: '0', new_salary: 0, contract_end_date: '2027-01-01', contract_remark: null, rate_items: [] },
    ));
    const result = await preview();
    expect(difference(result, 'basic_salary')).toMatchObject({ current: 100, proposed: 0, uncertainty_reasons: [] });
    expect(difference(result, 'contract_rate').proposed).toBe(0);
    expect(difference(result, 'contract_end_date')).toMatchObject({ current: '2026-12-01', proposed: '2027-01-01' });
    expect(difference(result, 'contract_remark').proposed).toBeNull();
    expect(difference(result, 'rate_items').proposed).toEqual([]);
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });

  test.each(['pending', 'blocked'])('flags %s managed history rather than claiming it was applied', async application_status => {
    rows.push(movement({ position: 'Assistant' }, { position: 'Lead' }, { application_status }));
    expect(difference(await preview(), 'position').uncertainty_reasons).toEqual(['movement_not_applied']);
    expect(rows[0].application_status).toBe(application_status);
  });

  test('malformed snapshots and invalid values produce safe uncertainty, not raw JSON', async () => {
    rows.push(movement(null, { position: { bank_account: 'hidden malformed value' } }));
    const result = await preview();
    expect(difference(result, 'position')).toMatchObject({ proposed: null, uncertainty_reasons: ['incomplete_history', 'invalid_snapshot_value', 'missing_previous_value'] });
    expect(JSON.stringify(result)).not.toContain('hidden malformed value');
  });

  test('empty legacy snapshots do not claim a complete history', async () => {
    rows.push(movement({}, {}));
    expect(await preview()).toEqual({ employee_id: employeeId, readOnly: true, differences: [], uncertainty_reasons: ['incomplete_history'] });
  });

  test('contradictory Join baseline aliases remain uncertain when later history depends on them', async () => {
    rows.push(movement({}, { position: 'Assistant', designation: 'Other baseline' }, { movement_type: 'Join', effective_date: new Date('2020-01-01') }));
    rows.push(movement({ position: 'Assistant' }, { position: 'Lead' }));
    expect(difference(await preview(), 'position').uncertainty_reasons).toEqual(['contradictory_aliases']);
  });

  test('already-matching well-formed changes need no correction', async () => {
    rows.push(movement({ position: 'Old' }, { position: 'Assistant' }));
    expect((await preview()).differences).toEqual([]);
  });
});

describe('management scope and compensation privacy', () => {
  test('rejects unauthenticated callers without reading an employee', async () => {
    await expect(previewMovementCorrections({}, employeeId)).rejects.toMatchObject({ statusCode: 401 });
    expect(prisma.employees.findFirst).not.toHaveBeenCalled();
  });

  test('own-record access is insufficient without employee management', async () => {
    role.allowed_modules = ['payroll'];
    await expect(preview()).rejects.toMatchObject({ statusCode: 403 });
    expect(prisma.employees.findFirst).not.toHaveBeenCalled();
    expect(prisma.employee_movements.findMany).not.toHaveBeenCalled();
  });

  test('own-record access does not bypass employee management branch scope', async () => {
    employee.branch_id = otherBranch;
    await expect(preview()).rejects.toMatchObject({ statusCode: 403, message: 'Access to this record is not permitted' });
    expect(prisma.employees.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.employees.findFirst.mock.calls[0][0].select).toEqual({ id: true, branch_id: true });
    expect(prisma.employee_movements.findMany).not.toHaveBeenCalled();
  });

  test.each(['missing', 'deleted'])('%s target returns a non-sensitive not-found error', async state => {
    if (state === 'missing') employee = null; else employee.deleted_at = new Date();
    await expect(preview()).rejects.toMatchObject({ statusCode: 404, message: 'Employee not found' });
    expect(prisma.employee_movements.findMany).not.toHaveBeenCalled();
  });

  test('validates IDs before querying', async () => {
    await expect(previewMovementCorrections(req, 'not-an-id')).rejects.toMatchObject({ statusCode: 400, message: 'Invalid employee ID' });
    expect(prisma.user_role_assignments.findFirst).not.toHaveBeenCalled();
  });

  test('redacts all pay fields, values and pay-only ambiguity without payroll management, including own records', async () => {
    role.allowed_modules = ['employees'];
    rows.push(movement({ position: 'Assistant', salary: 987654, rate_items: employee.rate_items },
      { position: 'Lead', basic_salary: 678901, salary: 456789, new_salary: 234567, salary_type: 'SECRET PAY TYPE', rate_items: [] }));
    const result = await preview();
    expect(result.differences).toHaveLength(1);
    expect(difference(result, 'position').uncertainty_reasons).toEqual([]);
    expect(JSON.stringify(result)).not.toMatch(/salary|contract_rate|rate_items|payroll_structure|987654|678901|456789|234567|2718|SECRET PAY TYPE|contradictory_aliases/);
    const selection = prisma.employees.findFirst.mock.calls[1][0].select;
    expect(Object.keys(selection).some(key => PAYROLL_FIELDS.has(key))).toBe(false);
  });

  test('payroll own-record access does not bypass payroll branch scope', async () => {
    prisma.user_role_assignments.findFirst
      .mockResolvedValueOnce({ app_roles: role })
      .mockResolvedValueOnce({ app_roles: { ...role, branch_id: otherBranch } });
    rows.push(movement({ salary: 100, position: 'Assistant' }, { salary: 200, position: 'Lead' }));
    expect((await preview()).differences.map(item => item.field)).toEqual(['position']);
  });

  test('does not disclose cross-branch history or compensation and marks the history incomplete', async () => {
    rows.push(movement({ salary: 100, position: 'Assistant', branch_id: otherBranch }, { salary: 200, position: 'Hidden history', branch_id: branchId }, { branch_id: otherBranch }));
    rows.push(movement({ salary: 200, position: 'Assistant' }, { salary: 300, position: 'Lead' }));
    const result = await preview();
    expect(result.differences.map(item => item.field)).toEqual(['position']);
    expect(difference(result, 'position').uncertainty_reasons).toEqual(['incomplete_history']);
    expect(JSON.stringify(result)).not.toContain('Hidden history');
    expect(JSON.stringify(result)).not.toContain(rows[0].id);
  });

  test('rechecks target branch when selecting current values to fail closed on a concurrent move', async () => {
    prisma.employees.findFirst.mockResolvedValueOnce({ id: employeeId, branch_id: branchId }).mockResolvedValueOnce(null);
    await expect(preview()).rejects.toMatchObject({ statusCode: 404 });
  });

  test('does not export database exception details', async () => {
    prisma.employee_movements.findMany.mockRejectedValueOnce(new Error('SQL includes secret salary 888888'));
    await expect(preview()).rejects.toMatchObject({ statusCode: 500, message: 'Unable to preview movement corrections' });
  });
});

describe('explicit reference evidence', () => {
  test.each([
    ['supervisor', 'line_manager'], ['bu', 'bu_full_name'], ['site', 'site'], ['head_of_department', 'head_of_department'],
  ])('%s labels never identify a destination by name', async (alias, field) => {
    rows.push(movement({ [alias]: 'Before' }, { [alias]: 'Ambiguous label' }));
    expect(difference(await preview(), field).uncertainty_reasons).toEqual(['missing_or_ambiguous_id']);
    expect(prisma.employees.findFirst).toHaveBeenCalledTimes(2);
    expect(prisma.branches.findFirst).not.toHaveBeenCalled();
    expect(prisma.work_locations.findFirst).not.toHaveBeenCalled();
  });

  test.each([
    ['reports_to', 'line_manager'], ['default_work_location_id', 'site'], ['branch_id', 'bu_full_name'],
  ])('changed labels with unchanged %s IDs remain ambiguous', async (key, label) => {
    employee[key] = id(32);
    if (key === 'branch_id') role.branch_id = id(32);
    references.push({ id: id(32), branch_id: branchId, deleted_at: null });
    rows.push(movement({ [key]: id(32), [label]: 'Before' }, { [key]: id(32), [label]: 'After' }, { branch_id: employee.branch_id }));
    expect(difference(await preview(), label).uncertainty_reasons).toEqual(['missing_or_ambiguous_id']);
  });

  test('invalid IDs are flagged without disclosing malformed values', async () => {
    rows.push(movement({ reports_to: null, supervisor: 'Before' }, { reports_to: 'not-a-uuid', supervisor: 'After' }));
    const result = await preview();
    expect(difference(result, 'reports_to')).toMatchObject({ proposed: null, uncertainty_reasons: ['invalid_snapshot_value', 'missing_or_ambiguous_id'] });
    expect(difference(result, 'line_manager').uncertainty_reasons).toEqual(['missing_or_ambiguous_id']);
    expect(JSON.stringify(result)).not.toContain('not-a-uuid');
  });

  test.each(['missing', 'deleted', 'out-of-scope'])('%s manager IDs require review', async state => {
    if (state !== 'missing') references.push({ id: id(30), branch_id: state === 'out-of-scope' ? otherBranch : branchId, deleted_at: state === 'deleted' ? new Date() : null });
    rows.push(movement({ reports_to: null, supervisor: 'Before' }, { reports_to: id(30), supervisor: 'After' }));
    const result = await preview();
    expect(difference(result, 'reports_to').uncertainty_reasons).toEqual(['missing_or_ambiguous_id']);
    expect(difference(result, 'line_manager').uncertainty_reasons).toEqual(['missing_or_ambiguous_id']);
  });

  test('rejects a site ID from a different branch', async () => {
    references.push({ id: id(31), branch_id: otherBranch, deleted_at: null });
    rows.push(movement({ default_work_location_id: null, site: 'Before' }, { default_work_location_id: id(31), site: 'After' }));
    expect(difference(await preview(), 'site').uncertainty_reasons).toEqual(['missing_or_ambiguous_id']);
  });

  test.each([
    ['reports_to', 'line_manager'], ['default_work_location_id', 'site'], ['head_of_department_id', 'head_of_department'],
  ])('accepts explicit existing %s without looking up names', async (key, label) => {
    references.push({ id: id(32), branch_id: branchId, deleted_at: null });
    rows.push(movement({ [key]: null, [label]: 'Before' }, { [key]: id(32), [label]: 'After' }));
    const result = await preview();
    expect(difference(result, key).uncertainty_reasons).toEqual([]);
    expect(difference(result, label).uncertainty_reasons).toEqual([]);
  });

  test('accepts an explicit authorized branch ID and paired label', async () => {
    role.branch_id = null;
    const globalReq = { user: { id: actorId, employeeId } };
    references.push({ id: otherBranch, deleted_at: null });
    rows.push(movement({ branch_id: branchId, bu: 'Before' }, { branch_id: otherBranch, bu: 'After' }));
    const result = await previewMovementCorrections(globalReq, employeeId);
    expect(difference(result, 'branch_id').uncertainty_reasons).toEqual([]);
    expect(difference(result, 'bu_full_name').uncertainty_reasons).toEqual([]);
  });
});
