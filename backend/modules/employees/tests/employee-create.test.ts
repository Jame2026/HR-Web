import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../../config/database.js';
import { EmployeeService } from '../services/employee.service.js';

test('employee creation validates duplicates and assigns schedules within the transaction', async () => {
  const original = prisma.$transaction;
  const calls: any[] = [];
  let templates: any = [{ id: 'configured', assigned_employee_ids: ['existing'] }];
  let duplicateCode = false;
  const repo = { findByCode: async () => duplicateCode ? {} : null, findByEmail: async () => null };
  const tx = {
    system_settings: { findUnique: async () => ({ value: JSON.stringify(templates) }), update: async (args: any) => calls.push(['settings', args]) },
    schedule_templates: { findFirst: async () => ({ id: 'legacy' }) },
    schedule_template_assignments: { create: async (args: any) => calls.push(['assignment', args]) },
    employees: { create: async (args: any) => { calls.push(['employee', args]); return { id: 'new' }; } },
  };
  (prisma as any).$transaction = async (fn: any) => fn(tx);
  const service = new EmployeeService(repo as any);
  const dto: any = { employee_code: ' E1 ', first_name: 'First', last_name: 'Last', email: ' TEST@EXAMPLE.COM ', start_date: '2026-11-12', schedule_template_id: 'configured' };
  try {
    await service.createEmployee(dto);
    assert.equal(calls[0][1].data.employee_code, 'E1');
    assert.equal(calls[0][1].data.email, 'test@example.com');
    assert.deepEqual(calls[0][1].data.start_date, new Date('2026-11-12T00:00:00.000Z'));
    const saved = JSON.parse(calls[1][1].data.value);
    assert.deepEqual(saved[0].assigned_employee_ids, ['existing', 'new']);
    assert.equal(saved[0].total_employee, 2);
    calls.length = 0; templates = [];
    await service.createEmployee({ ...dto, schedule_template_id: '11111111-1111-4111-8111-111111111111' });
    assert.equal(calls[1][0], 'assignment');
    assert.equal(calls[1][1].data.employee_id, 'new');
    calls.length = 0; duplicateCode = true;
    await assert.rejects(service.createEmployee(dto), /Employee with code E1 already exists/);
    assert.equal(calls.length, 0);
    duplicateCode = false;
    await assert.rejects(service.createEmployee({ ...dto, schedule_template_id: 'missing' }), /Working schedule not found/);
    assert.equal(calls.length, 0);
  } finally {
    (prisma as any).$transaction = original;
    await prisma.$disconnect();
  }
});
