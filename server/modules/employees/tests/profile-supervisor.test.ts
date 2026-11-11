import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../../config/database.js';
import { EmployeeService } from '../services/employee.service.js';

test('profile relations return only the currently assigned active supervisor', async () => {
  const restores: (() => void)[] = [];
  const stub = (target: any, key: string, value: any) => {
    const original = target[key]; target[key] = value;
    restores.push(() => { target[key] = original; });
  };
  let reportsTo: string | null = null;
  let managerAvailable = true;
  let managerLookups = 0;
  const manager = { id: 'manager', first_name: 'Correct', last_name: 'Supervisor', role: 'Manager' };
  stub(prisma.employees, 'findFirst', async ({ where }: any) => {
    if (where.id === 'employee') return { id: 'employee', reports_to: reportsTo };
    managerLookups++;
    assert.equal(where.id, 'manager');
    assert.equal(where.deleted_at, null);
    return managerAvailable ? manager : null;
  });
  for (const table of [prisma.employees, prisma.user_role_assignments, prisma.interviews, prisma.leave_requests, prisma.payroll_records]) {
    stub(table, 'findMany', async () => []);
  }
  try {
    const service = new EmployeeService();
    assert.equal((await service.getProfileRelations('employee'))?.manager, null);
    assert.equal(managerLookups, 0);
    reportsTo = 'manager';
    assert.deepEqual((await service.getProfileRelations('employee'))?.manager, manager);
    reportsTo = null;
    assert.equal((await service.getProfileRelations('employee'))?.manager, null);
    reportsTo = 'employee';
    assert.equal((await service.getProfileRelations('employee'))?.manager, null);
    reportsTo = 'manager'; managerAvailable = false;
    assert.equal((await service.getProfileRelations('employee'))?.manager, null);
  } finally {
    restores.reverse().forEach((restore) => restore());
    await prisma.$disconnect();
  }
});
