import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../../config/database.js';
import { EmployeeProfileService } from '../services/employee-profile.service.js';

test('profile preserves candidate matching precedence and enrichment', async () => {
  const restores: (() => void)[] = [];
  const stub = (target: any, key: string, value: any) => {
    const original = target[key]; target[key] = value;
    restores.push(() => { target[key] = original; });
  };
  const employee = { id: 'employee', candidate_id: null, candidate_code: null, phone: '012345678', reports_to: 'manager', expected_salary: 100, skills: ['existing'], languages: [], location: 'office' };
  let lookup: any; let candidateLookup: any; let update: any;
  stub(prisma.employees, 'findFirst', async (args: any) => {
    if (args.where.id === 'manager') return { first_name: 'Jane', last_name: 'Doe' };
    if (args.where.id === 'recruiter') return { first_name: 'R', last_name: 'Smith' };
    lookup = args.where; return employee;
  });
  stub(prisma.employees, 'findMany', async () => [{ id: 'report' }]);
  stub(prisma.employees, 'updateMany', async (args: any) => { update = args; return { count: 1 }; });
  stub(prisma.candidates, 'findFirst', async (args: any) => {
    candidateLookup = args.where;
    return { id: 'candidate', candidate_code: 'C1', location: 'candidate location', skills: ['candidate'], languages: ['English'], expected_salary: 200, tags: ['tag'], assigned_recruiter_id: 'recruiter' };
  });
  stub(prisma.candidate_applications, 'findMany', async () => [{ id: 'application', job_postings: { title: 'Developer' } }]);
  try {
    const result = await new EmployeeProfileService().getProfile({ userId: 'user', employeeId: 'employee', email: 'TEST@EXAMPLE.COM' });
    assert.deepEqual(lookup, { deleted_at: null, id: 'employee' });
    assert.deepEqual(candidateLookup, { email: { equals: 'test@example.com', mode: 'insensitive' }, deleted_at: null });
    assert.equal(update.data.candidate_id, 'candidate');
    assert.equal(result.employee?.location, 'office');
    assert.deepEqual(result.employee?.skills, ['existing']);
    assert.deepEqual(result.employee?.languages, ['English']);
    assert.equal(result.employee?.expected_salary, 100);
    assert.equal(result.employee?.assigned_recruiter_name, 'Smith R');
    assert.deepEqual(result.employee?.applications, [{ id: 'application', job_posting: { title: 'Developer' } }]);
    assert.equal(result.manager, 'Doe Jane');
    assert.deepEqual(result.directReports, [{ id: 'report' }]);
    employee.candidate_id = 'candidate-id' as any;
    await new EmployeeProfileService().getProfile({ userId: 'user', email: 'TEST@EXAMPLE.COM' });
    assert.deepEqual(candidateLookup, { id: 'candidate-id', deleted_at: null });
    employee.candidate_id = null;
    await new EmployeeProfileService().getProfile({ userId: 'user', email: '85512345678@phone.hrmsystem.local' });
    assert.deepEqual(candidateLookup, { phone: '012345678', deleted_at: null });
    assert.ok('OR' in lookup && Array.isArray(lookup.OR));
    assert.ok(lookup.OR.some((item: any) => item.phone?.in.includes('+85512345678')));
  } finally {
    restores.reverse().forEach((restore) => restore());
    await prisma.$disconnect();
  }
});
