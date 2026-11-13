import { test, expect } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';

export function registerOrganizationScenarios(context) {
  const { app, prisma, prefix, read, tokenService } = context;
  (process.env.E2E_ORGANIZATION_READS === '1' ? test : test.skip)('employee organization fields and report filters match PostgreSQL', async () => {
    const list = await read('/employees?page=1&limit=1').expect(200);
    expect(list.body.data.length).toBeGreaterThan(0);
    const id = list.body.data[0].id;
    const row = await prisma.employees.findUnique({ where: { id }, select: { branch_id: true, department: true } });
    const employee = await read(`/employees/${id}`).expect(200);
    expect(employee.body.data.branch_id).toBe(row.branch_id);
    expect(employee.body.data.department).toBe(row.department);
    const filters = await read('/analytics/report-filters').expect(200);
    const rows = await prisma.employees.findMany({ where: { deleted_at: null, status: 'active' }, distinct: ['department'], select: { department: true } });
    expect(new Set(filters.body.data.departments)).toEqual(new Set(rows.map(item => item.department).filter(Boolean)));
  });
  (process.env.E2E_EXPECT_RESTRICTED === '1' ? test : test.skip)('restricted user cannot delete a department', async () => {
    await request(app).delete(`${prefix}/organization/departments/${randomUUID()}`).auth(context.tokens.accessToken, { type: 'bearer' }).expect(403);
  });
  (process.env.E2E_EXPECT_RESTRICTED === '1' ? test : test.skip)('restricted user branch directory respects assigned role', async () => {
    const claims = await tokenService.verifyAccessToken(context.tokens.accessToken);
    const assignment = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: claims.sub }, { email: { equals: process.env.E2E_LOGIN_EMAIL, mode: 'insensitive' } }] }, select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' } });
    expect(assignment?.app_roles).toBeTruthy();
    const response = await read('/organization/branches');
    const directoryStatus = response.status === 200 ? 'branch-scoped' : `status ${response.status}`;
    console.log(`Restricted branch directory: ${directoryStatus}; role ${assignment.app_roles.branch_id ? 'has branch' : 'has no branch'}`);
    if (response.status === 200) {
      const role = assignment.app_roles;
      expect(role.branch_id).toBeTruthy();
      expect(response.body.data.branches.every(branch => branch.id === role.branch_id)).toBe(true);
    } else expect(response.status).toBe(403);
  });
  (process.env.E2E_BRANCH_SCOPE === '1' ? test : test.skip)('temporary branch-scoped role rejects another branch', async () => {
    const claims = await tokenService.verifyAccessToken(context.tokens.accessToken);
    const assignment = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, user_id: claims.sub }, orderBy: { updated_at: 'desc' } });
    expect(assignment).toBeTruthy();
    const branches = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true }, take: 2 });
    expect(branches.length).toBe(2);
    const role = await prisma.app_roles.create({ data: { name: `e2e-branch-${randomUUID()}`, branch_id: branches[0].id, allowed_modules: ['branches'], is_admin: false } });
    let foreignDepartment;
    try {
      foreignDepartment = await prisma.departments.create({ data: { name: `e2e-foreign-${randomUUID()}`, branch_id: branches[1].id } });
      await prisma.user_role_assignments.update({ where: { id: assignment.id }, data: { role_id: role.id } });
      const directory = await read('/organization/branches').expect(200);
      expect(directory.body.data.branches.every(branch => branch.id === branches[0].id)).toBe(true);
      expect(directory.body.data.branches.some(branch => branch.id === branches[1].id)).toBe(false);
      await request(app).patch(`${prefix}/organization/departments/${foreignDepartment.id}`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ name: 'e2e-denied' }).expect(403);
      const after = await prisma.departments.findUnique({ where: { id: foreignDepartment.id } });
      expect(after.name).toBe(foreignDepartment.name);
      expect(after.branch_id).toBe(branches[1].id);
      expect(after.updated_at).toEqual(foreignDepartment.updated_at);
      expect(await prisma.audit_logs.count({ where: { entity_id: foreignDepartment.id, entity_type: 'department' } })).toBe(0);
    } finally {
      await prisma.user_role_assignments.updateMany({ where: { id: assignment.id, role_id: role.id }, data: { role_id: assignment.role_id, updated_at: assignment.updated_at } });
      await prisma.app_roles.delete({ where: { id: role.id } });
      if (foreignDepartment) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: foreignDepartment.id, entity_type: 'department' } });
        await prisma.departments.deleteMany({ where: { id: foreignDepartment.id } });
      }
    }
  });
  (process.env.E2E_ORGANIZATION_WRITES === '1' ? test : test.skip)('organization employee level CRUD persists and audits', async () => {
    const name = `e2e-organization-${randomUUID()}`;
    let id;
    try {
      const created = await request(app).post(`${prefix}/organization/employee-levels`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ name }).expect(201);
      id = created.body.data.id;
      expect((await prisma.employee_levels.findUnique({ where: { id } })).name).toBe(name);
      await request(app).patch(`${prefix}/organization/employee-levels/${id}`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ remark: 'e2e updated' }).expect(200);
      expect((await prisma.employee_levels.findUnique({ where: { id } })).remark).toBe('e2e updated');
      await request(app).delete(`${prefix}/organization/employee-levels/${id}`).auth(context.tokens.accessToken, { type: 'bearer' }).expect(200);
      expect((await prisma.employee_levels.findUnique({ where: { id } })).deleted_at).not.toBeNull();
      expect(await prisma.audit_logs.count({ where: { entity_id: id, entity_type: 'employee_level' } })).toBeGreaterThanOrEqual(3);
    } finally {
      if (id) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: id, entity_type: 'employee_level' } });
        await prisma.employee_levels.deleteMany({ where: { id, name } });
      }
    }
  });
  (process.env.E2E_ORGANIZATION_WRITES === '1' ? test : test.skip)('department parent relationship persists and rejects self-parenting', async () => {
    const marker = `e2e-department-${randomUUID()}`;
    const ids = [];
    const body = name => ({ name, parent_department_id: null, parent_department_name: null, head_of_department_id: null, head_of_department_name: null, sort_order: 0, status: 'active' });
    try {
      const parent = await request(app).post(`${prefix}/organization/departments`).auth(context.tokens.accessToken, { type: 'bearer' }).send(body(`${marker}-parent`)).expect(201);
      ids.push(parent.body.data.id);
      const child = await request(app).post(`${prefix}/organization/departments`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ ...body(`${marker}-child`), parent_department_id: ids[0], parent_department_name: `${marker}-parent` }).expect(201);
      ids.push(child.body.data.id);
      expect((await prisma.departments.findUnique({ where: { id: ids[1] } })).parent_department_id).toBe(ids[0]);
      await request(app).patch(`${prefix}/organization/departments/${ids[1]}`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ parent_department_id: ids[1] }).expect(400);
      expect((await prisma.departments.findUnique({ where: { id: ids[1] } })).parent_department_id).toBe(ids[0]);
    } finally {
      ids.reverse();
      for (const id of ids) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: id, entity_type: 'department' } });
        await prisma.departments.deleteMany({ where: { id, name: { startsWith: marker } } });
      }
    }
  });
}
