import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/asset_org_scope_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');

const branchA = randomUUID(), branchB = randomUUID();
const engDeptId = randomUUID(), platformDeptId = randomUUID(), finDeptId = randomUUID();
const techDivId = randomUUID(), opsDivId = randomUUID();
const superId = randomUUID(), buAdminId = randomUUID(), chairId = randomUUID();
const hodId = randomUUID(), supId = randomUUID(), headDivId = randomUUID();
const qaEmpId = randomUUID(), subEmpId = randomUUID(), finEmpId = randomUUID();
const reportEmpId = randomUUID(), empOnlyId = randomUUID(), approverId = randomUUID();

async function seedRoleUser(id, email, { name, category = null, isAdmin = false, branchId = branchA, allowedModules = ['it-management'], department = null, division = null, reportsTo = null }) {
  store.tables.users.push({ id, email, deleted_at: null, banned_until: null });
  store.tables.employees.push({
    id, email, first_name: name, last_name: 'User', branch_id: branchId,
    department, division, reports_to: reportsTo, role: 'STAFF', deleted_at: null, status: 'active',
  });
  store.tables.user_role_assignments.push({
    user_id: id, email, display_name: name, deleted_at: null, updated_at: new Date().toISOString(),
    app_roles: { name, category, branch_id: branchId, is_admin: isAdmin, allowed_modules: allowedModules },
  });
  return (await tokenService.createSession({ id, email })).accessToken;
}

let tokens = {};

afterAll(() => cacheService.clear());
beforeEach(async () => {
  jest.restoreAllMocks();
  store.reset();
  cacheService.clear();
  store.tables.branches.push({ id: branchA, name: 'HQ', status: 'active', deleted_at: null }, { id: branchB, name: 'Branch B', status: 'active', deleted_at: null });
  store.tables.divisions.push(
    { id: techDivId, name: 'Tech Division', branch_id: branchA, head_of_division_id: headDivId, status: 'active', deleted_at: null, sort_order: 1 },
    { id: opsDivId, name: 'Ops Division', branch_id: branchA, head_of_division_id: randomUUID(), status: 'active', deleted_at: null, sort_order: 2 },
  );
  store.tables.departments.push(
    { id: engDeptId, name: 'Engineering', branch_id: branchA, parent_department_id: null, head_of_department_id: hodId, status: 'active', deleted_at: null, sort_order: 1 },
    { id: platformDeptId, name: 'Platform', branch_id: branchA, parent_department_id: engDeptId, head_of_department_id: null, status: 'active', deleted_at: null, sort_order: 2 },
    { id: finDeptId, name: 'Finance', branch_id: branchA, parent_department_id: null, head_of_department_id: supId, status: 'active', deleted_at: null, sort_order: 3 },
  );
  store.tables.employees.push(
    { id: qaEmpId, email: 'qa@test.invalid', first_name: 'QA', last_name: 'Eng', branch_id: branchA, department: 'QA', division: 'Tech Division', reports_to: null, deleted_at: null, status: 'active' },
    { id: subEmpId, email: 'plat@test.invalid', first_name: 'Plat', last_name: 'Eng', branch_id: branchA, department: 'Platform', division: 'Tech Division', reports_to: null, deleted_at: null, status: 'active' },
    { id: finEmpId, email: 'fin@test.invalid', first_name: 'Fin', last_name: 'Staff', branch_id: branchA, department: 'Finance', division: 'Ops Division', reports_to: supId, deleted_at: null, status: 'active' },
    { id: reportEmpId, email: 'rep@test.invalid', first_name: 'Direct', last_name: 'Report', branch_id: branchA, department: 'Sales', division: 'Ops Division', reports_to: supId, deleted_at: null, status: 'active' },
  );
  tokens = {
    superAdmin: await seedRoleUser(superId, 'super@test.invalid', { name: 'Super Admin', category: 'super_admin', isAdmin: true, branchId: null }),
    buAdmin: await seedRoleUser(buAdminId, 'buadmin@test.invalid', { name: 'IT Admin', category: 'admin', isAdmin: false, branchId: branchA }),
    chair: await seedRoleUser(chairId, 'chair@test.invalid', { name: 'Chairperson', category: 'chairperson', isAdmin: false, branchId: branchA }),
    hod: await seedRoleUser(hodId, 'hod@test.invalid', { name: 'Head of Department', category: 'admin', isAdmin: false, branchId: branchA, allowedModules: ['employees', 'it-management'], department: 'Engineering', division: 'Tech Division' }),
    sup: await seedRoleUser(supId, 'sup@test.invalid', { name: 'Supervisor', category: 'line_manager', isAdmin: false, branchId: branchA, allowedModules: ['employees', 'it-management'], department: 'Finance', division: 'Ops Division' }),
    headDiv: await seedRoleUser(headDivId, 'hdiv@test.invalid', { name: 'Head of Division', category: 'line_manager', isAdmin: false, branchId: branchA, department: null, division: 'Tech Division' }),
    emp: await seedRoleUser(empOnlyId, 'emp@test.invalid', { name: 'Employee', category: 'employee', isAdmin: false, branchId: branchA, allowedModules: ['employees'], department: 'Finance', division: 'Ops Division' }),
    approver: await seedRoleUser(approverId, 'apr@test.invalid', { name: 'BU Approver', category: 'admin', isAdmin: true, branchId: branchA }),
  };
});

describe('/api/it org-level role scoping', () => {
  test('Super Admin and BU Admin manage expected scope while Chairperson and Employee cannot manage', async () => {
    store.tables.it_assets.push(
      { id: randomUUID(), name: 'A Laptop', asset_tag: 'AST-A1', type: 'Laptop', category: 'Laptop', branch_id: branchA, department: 'Engineering', employee_id: null, status: 'inventory', deleted_at: null },
      { id: randomUUID(), name: 'B Laptop', asset_tag: 'AST-B1', type: 'Laptop', category: 'Laptop', branch_id: branchB, department: 'HR', employee_id: null, status: 'inventory', deleted_at: null },
      { id: randomUUID(), name: 'Own Laptop', asset_tag: 'AST-EMP', type: 'Laptop', category: 'Laptop', branch_id: branchA, department: 'Finance', employee_id: empOnlyId, status: 'active', deleted_at: null },
    );
    const superData = await request(app).get(`/api/it/management-data?branchId=${branchB}`).auth(tokens.superAdmin, { type: 'bearer' }).expect(200);
    expect(superData.body.data.accessScope).toMatchObject({ tier: 'all', canManage: true, canManageSettings: true });
    expect(superData.body.data.assets).toHaveLength(1);
    const buData = await request(app).get(`/api/it/management-data?branchId=${branchA}`).auth(tokens.buAdmin, { type: 'bearer' }).expect(200);
    expect(buData.body.data.accessScope).toMatchObject({ tier: 'branch', canManage: true, canManageSettings: true });
    expect(buData.body.data.assets).toHaveLength(2);
    await request(app).get(`/api/it/management-data?branchId=${branchB}`).auth(tokens.buAdmin, { type: 'bearer' }).expect(403);
    await request(app).put('/api/it/assets/conditions').auth(tokens.buAdmin, { type: 'bearer' }).send({ version: null, conditions: [{ id: 'new', name: 'New', status: 'Active' }] }).expect(200);
    const chairData = await request(app).get(`/api/it/management-data?branchId=${branchA}`).auth(tokens.chair, { type: 'bearer' }).expect(200);
    expect(chairData.body.data.accessScope).toMatchObject({ canManage: false, canManageSettings: false });
    await request(app).post('/api/it/assets').auth(tokens.chair, { type: 'bearer' }).send({ name: 'Chair Asset', type: 'Laptop', category: 'Laptop', branch_id: branchA, status: 'inventory' }).expect(403);
    await request(app).get(`/api/it/management-data?branchId=${branchA}`).auth(tokens.emp, { type: 'bearer' }).expect(403);
    const mine = await request(app).get('/api/it/assets/mine').auth(tokens.emp, { type: 'bearer' }).expect(200);
    expect(mine.body.data.map((item) => item.asset_tag)).toEqual(['AST-EMP']);
  });

  test('Head of Department and Supervisor are scoped to own/child departments and direct reports with read-only settings', async () => {
    const engAssetId = randomUUID(), subAssetId = randomUUID(), finAssetId = randomUUID(), reportAssetId = randomUUID(), qaAssetId = randomUUID();
    store.tables.it_assets.push(
      { id: engAssetId, name: 'Eng Laptop', asset_tag: 'ENG-1', type: 'Laptop', category: 'Laptop', branch_id: branchA, employee_id: hodId, status: 'active', deleted_at: null },
      { id: subAssetId, name: 'Platform Monitor', asset_tag: 'PLT-1', type: 'Monitor', category: 'Monitor', branch_id: branchA, employee_id: subEmpId, status: 'active', deleted_at: null },
      { id: qaAssetId, name: 'QA Tablet', asset_tag: 'QA-1', type: 'Tablet', category: 'Tablet', branch_id: branchA, employee_id: qaEmpId, status: 'active', deleted_at: null },
      { id: finAssetId, name: 'Fin Laptop', asset_tag: 'FIN-1', type: 'Laptop', category: 'Laptop', branch_id: branchA, employee_id: finEmpId, status: 'active', deleted_at: null },
      { id: reportAssetId, name: 'Report Phone', asset_tag: 'REP-1', type: 'Phone', category: 'Phone', branch_id: branchA, employee_id: reportEmpId, status: 'active', deleted_at: null },
    );

    const hodData = await request(app).get(`/api/it/management-data?branchId=${branchA}`).auth(tokens.hod, { type: 'bearer' }).expect(200);
    expect(hodData.body.data.accessScope).toMatchObject({ tier: 'department_division', canManage: true, canManageSettings: false });
    expect(hodData.body.data.assets.map((a) => a.asset_tag).sort()).toEqual(['ENG-1', 'PLT-1']);
    expect(hodData.body.data.employees.map((e) => e.id).sort()).toEqual([hodId, subEmpId].sort());

    await request(app).get(`/api/it/assets/${engAssetId}/details`).auth(tokens.hod, { type: 'bearer' }).expect(200);
    await request(app).get(`/api/it/assets/${finAssetId}/details`).auth(tokens.hod, { type: 'bearer' }).expect(403);
    await request(app).get(`/api/it/assets/${qaAssetId}/details`).auth(tokens.hod, { type: 'bearer' }).expect(403);
    await request(app).put(`/api/it/assets/${finAssetId}`).auth(tokens.hod, { type: 'bearer' }).send({ name: 'Hacked' }).expect(403);
    await request(app).delete(`/api/it/assets/${finAssetId}`).auth(tokens.hod, { type: 'bearer' }).expect(403);
    await request(app).post('/api/it/assets/assign').auth(tokens.hod, { type: 'bearer' }).send({ asset_id: engAssetId, employee_id: finEmpId }).expect(403);
    await request(app).post('/api/it/assets/assign-by-tags').auth(tokens.hod, { type: 'bearer' }).send({ employee_id: subEmpId, asset_tags: ['FIN-1'] }).expect(403);

    await request(app).get('/api/it/assets/conditions').auth(tokens.hod, { type: 'bearer' }).expect(200);
    await request(app).put('/api/it/assets/conditions').auth(tokens.hod, { type: 'bearer' }).send({ version: null, conditions: [{ id: 'new', name: 'New', status: 'Active' }] }).expect(403);
    await request(app).put('/api/it/assets/purposes').auth(tokens.hod, { type: 'bearer' }).send({ version: null, purposes: [{ id: 'office', name: 'Office', status: 'Active' }] }).expect(403);
    await request(app).put('/api/it/assets/brands').auth(tokens.hod, { type: 'bearer' }).send({ version: null, brands: [{ id: 'dell', name: 'Dell', status: 'Active' }] }).expect(403);
    await request(app).put('/api/it/assets/categories').auth(tokens.hod, { type: 'bearer' }).send({ branch_id: branchA, version: null, categories: [] }).expect(403);
    await request(app).put('/api/it/assets/tagging').auth(tokens.hod, { type: 'bearer' }).send({ branch_id: branchA, version: null, settings: { propertyOf: 'HQ', taggingMode: 'Auto', prefix: 'AST', tagSegment: 'Tag', sequenceNumber: '0001' } }).expect(403);

    const supData = await request(app).get(`/api/it/management-data?branchId=${branchA}`).auth(tokens.sup, { type: 'bearer' }).expect(200);
    expect(supData.body.data.assets.map((a) => a.asset_tag).sort()).toEqual(['FIN-1', 'REP-1']);
    await request(app).post('/api/it/assets').auth(tokens.sup, { type: 'bearer' }).send({ name: 'Cross Emp', type: 'Laptop', category: 'Laptop', branch_id: branchA, employee_id: subEmpId, status: 'active' }).expect(403);
    await request(app).post('/api/it/assets').auth(tokens.sup, { type: 'bearer' }).send({ name: 'Fin Printer', type: 'Printer', category: 'Printer', branch_id: branchA, status: 'inventory' }).expect(201);

    await request(app).get(`/api/employees/${subEmpId}/assets`).auth(tokens.hod, { type: 'bearer' }).expect(200);
    await request(app).get(`/api/employees/${finEmpId}/assets`).auth(tokens.hod, { type: 'bearer' }).expect(403);
    const catalogAssetId = randomUUID();
    store.tables.it_assets.push({ id: catalogAssetId, name: 'Stock Monitor', asset_tag: 'STK-1', type: 'Monitor', category: 'Monitor', branch_id: branchA, employee_id: null, status: 'inventory', deleted_at: null });
    const catalog = await request(app).get(`/api/employees/assets/catalog?branchId=${branchA}`).auth(tokens.sup, { type: 'bearer' }).expect(200);
    expect(catalog.body.data.map((a) => a.id)).toContain(catalogAssetId);
  });

  test('Head of Division manages division assets and purchase/repair requests across division units', async () => {
    store.tables.system_settings.push({
      key: 'it_asset_categories',
      value: JSON.stringify({ version: 'v1', categories: [{ id: 'laptop', name: 'Laptop', subType: 'Computer', status: 'Active', allowRequest: true, manageQuantity: true, trackSerialNumber: false, trackTagging: false, trackWarranty: false }] }),
    });
    store.tables.it_asset_approval_settings.push({ branch_id: branchA, bu_user_id: buAdminId, finance_user_id: approverId, approval_mode: 'AND', revision: randomUUID() });
    const qaAssetId = randomUUID(), finAssetId = randomUUID();
    store.tables.it_assets.push(
      { id: qaAssetId, name: 'QA Laptop', asset_tag: 'QA-L1', type: 'Computer', category: 'Laptop', branch_id: branchA, employee_id: qaEmpId, status: 'active', deleted_at: null, condition: 'Good', site: 'HQ' },
      { id: finAssetId, name: 'Fin Laptop', asset_tag: 'FIN-L1', type: 'Computer', category: 'Laptop', branch_id: branchA, employee_id: finEmpId, status: 'active', deleted_at: null, condition: 'Good', site: 'HQ' },
    );

    const hdivData = await request(app).get(`/api/it/management-data?branchId=${branchA}`).auth(tokens.headDiv, { type: 'bearer' }).expect(200);
    expect(hdivData.body.data.accessScope).toMatchObject({ tier: 'department_division', canManageSettings: false, divisions: ['Tech Division'] });
    expect(hdivData.body.data.assets.map((a) => a.id)).toEqual([qaAssetId]);

    await request(app).post('/api/it/assets/requests').auth(tokens.headDiv, { type: 'bearer' }).send({
      kind: 'repair', branch_id: branchA, asset_id: finAssetId, quantity: 1, reason: 'Broken hinge', estimated_cost: 50, currency: 'USD', required_date: '2026-12-01', attachments: [],
    }).expect(403);
    await request(app).post('/api/it/assets/requests').auth(tokens.headDiv, { type: 'bearer' }).send({
      kind: 'purchase', branch_id: branchA, category_id: 'laptop', asset_name: 'MacBook', specifications: 'M4', requested_for: 'Finance', quantity: 1, reason: 'Cross dept', estimated_cost: 1200, currency: 'USD', required_date: '2026-12-01', attachments: [],
    }).expect(403);

    const createdReq = await request(app).post('/api/it/assets/requests').auth(tokens.headDiv, { type: 'bearer' }).send({
      kind: 'purchase', branch_id: branchA, category_id: 'laptop', asset_name: 'MacBook Pro', specifications: 'M4 32GB', requested_for: 'Tech Division', quantity: 1, reason: 'Division workstation', estimated_cost: 1500, currency: 'USD', required_date: '2026-12-01', attachments: [],
    }).expect(201);
    const buAppr = await request(app).post(`/api/it/assets/requests/${createdReq.body.data.id}/decision`).auth(tokens.buAdmin, { type: 'bearer' }).send({ expected_revision: createdReq.body.data.revision, action: 'approve', remark: 'OK' }).expect(200);
    const finAppr = await request(app).post(`/api/it/assets/requests/${createdReq.body.data.id}/decision`).auth(tokens.approver, { type: 'bearer' }).send({ expected_revision: buAppr.body.data.revision, action: 'approve', remark: 'OK' }).expect(200);
    const purchased = await request(app).post(`/api/it/assets/requests/${createdReq.body.data.id}/decision`).auth(tokens.headDiv, { type: 'bearer' }).send({ expected_revision: finAppr.body.data.revision, action: 'mark_purchased', remark: 'Ordered' }).expect(200);
    await request(app).post(`/api/it/assets/requests/${createdReq.body.data.id}/decision`).auth(tokens.headDiv, { type: 'bearer' }).send({
      expected_revision: purchased.body.data.revision,
      action: 'receive',
      remark: 'Delivered',
      assets: [{ name: 'MacBook Pro', type: 'Computer', category: 'Laptop', price: 1500, price_currency: 'USD', condition: 'New', site: 'HQ' }],
    }).expect(200);

    const refreshed = await request(app).get(`/api/it/management-data?branchId=${branchA}`).auth(tokens.headDiv, { type: 'bearer' }).expect(200);
    const received = refreshed.body.data.assets.find((a) => a.name === 'MacBook Pro');
    expect(received).toMatchObject({ name: 'MacBook Pro', status: 'inventory' });
  });
});
