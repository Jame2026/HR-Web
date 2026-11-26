import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/asset_options_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const branchId = randomUUID(), employeeId = randomUUID();
let token;
const purpose = { id: 'custom', name: 'Custom purpose', remark: 'Saved option', status: 'Active' };
afterAll(() => cacheService.clear());
beforeEach(async () => {
  store.reset(); cacheService.clear();
  const email = 'options@example.invalid';
  store.tables.employees.push({ id: employeeId, email, branch_id: branchId, role: 'STAFF', deleted_at: null, status: 'active' });
  store.tables.branches.push({ id: branchId, name: 'OPS', deleted_at: null });
  store.tables.user_role_assignments.push({ user_id: employeeId, email, deleted_at: null, app_roles: { name: 'IT Manager', branch_id: branchId, is_admin: false, allowed_modules: ['it_management', 'it-management'] } });
  token = (await tokenService.createSession({ id: employeeId, email })).accessToken;
  const categories = [{ id: 'Laptop', name: 'Laptop', subType: 'Hardware' }, { id: 'Desk', name: 'Desk', subType: 'Furniture' }].map(item => ({ ...item, trackingBadges: [], keywords: [], trackTagging: false, trackSerialNumber: false, trackWarranty: false }));
  store.tables.system_settings.push({ key: `it_asset_categories:${branchId}`, value: JSON.stringify({ version: randomUUID(), categories }) });
});

describe.each(['/api', '/api/v1'])('%s dynamic asset options', prefix => {
  const call = (method, path, body) => request(app)[method](`${prefix}/it/assets${path}`).auth(token, { type: 'bearer' }).send(body);
  const save = (purposes, version = null) => call('put', '/purposes', { branch_id: branchId, version, purposes });
  const read = () => call('get', `/purposes?branchId=${branchId}`);
  const create = (overrides = {}) => call('post', '', { branch_id: branchId, category: 'Laptop', name: 'Unit', ...overrides });

  test('Use For has no built-in options and CRUD persists names, remarks and deletions', async () => {
    expect((await read().expect(200)).body.data).toEqual({ version: null, purposes: [] });
    const added = await save([purpose]).expect(200);
    expect((await read().expect(200)).body.data.purposes).toEqual([purpose]);
    const edited = await save([{ ...purpose, name: 'Renamed', remark: 'Updated' }], added.body.data.version).expect(200);
    expect(edited.body.data.purposes[0]).toMatchObject({ name: 'Renamed', remark: 'Updated' });
    await save([], edited.body.data.version).expect(200);
    expect((await read().expect(200)).body.data.purposes).toEqual([]);
  });
  test('Use For settings require management access in the requested business unit', async () => {
    await request(app).get(`${prefix}/it/assets/purposes?branchId=${branchId}`).expect(401);
    await request(app).put(`${prefix}/it/assets/purposes`).send({}).expect(401);
    const foreign = randomUUID();
    await call('get', `/purposes?branchId=${foreign}`).expect(403);
    await call('put', '/purposes', { branch_id: foreign, version: null, purposes: [purpose] }).expect(403);
  });
  test('duplicate names, blank values and stale versions cannot overwrite saved options', async () => {
    await save([purpose, { ...purpose, id: 'another', name: 'CUSTOM PURPOSE' }]).expect(400);
    await save([{ ...purpose, name: '  ' }]).expect(400);
    await save([purpose]).expect(200);
    await save([]).expect(409);
    expect((await read().expect(200)).body.data.purposes).toEqual([purpose]);
  });
  test('create, category change, and direct type edits derive Type from the category', async () => {
    const created = await create({ type: 'Spoofed' }).expect(201);
    expect(created.body.data.type).toBe('Hardware');
    const updated = await call('put', `/${created.body.data.id}`, { category: 'Desk', type: 'Spoofed again' }).expect(200);
    expect(updated.body.data.type).toBe('Furniture');
    const edited = await call('put', `/${created.body.data.id}`, { type: 'Other' }).expect(200);
    expect(edited.body.data.type).toBe('Furniture');
  });
  test('configured Use For options reject inactive and unknown choices on create and update', async () => {
    await save([purpose, { ...purpose, id: 'inactive', name: 'Inactive purpose', status: 'Inactive' }]).expect(200);
    await create({ use_for: 'Inactive purpose' }).expect(400);
    await create({ use_for: 'Unknown purpose' }).expect(400);
    const created = await create({ use_for: purpose.name }).expect(201);
    await call('put', `/${created.body.data.id}`, { use_for: 'Unknown purpose' }).expect(400);
    expect(store.tables.it_assets[0].use_for).toBe(purpose.name);
  });
  test('saved category types up to the category limit remain valid asset inputs', async () => {
    const row = store.tables.system_settings.find(item => item.key === `it_asset_categories:${branchId}`);
    const config = JSON.parse(row.value);
    const type = 'T'.repeat(255);
    config.categories[0].subType = type;
    row.value = JSON.stringify(config);
    const created = await create({ type }).expect(201);
    expect(created.body.data.type).toBe(type);
    await call('put', `/${created.body.data.id}`, { type }).expect(200);
  });
  test('renaming or deleting a purpose preserves existing asset values and allows clearing them', async () => {
    const added = await save([purpose]).expect(200);
    const created = await create({ use_for: purpose.name }).expect(201);
    const edited = await save([{ ...purpose, name: 'Renamed' }], added.body.data.version).expect(200);
    await call('put', `/${created.body.data.id}`, { name: 'Updated unit', use_for: purpose.name }).expect(200);
    await save([], edited.body.data.version).expect(200);
    await call('put', `/${created.body.data.id}`, { use_for: purpose.name }).expect(200);
    await create({ use_for: purpose.name }).expect(400);
    await call('put', `/${created.body.data.id}`, { use_for: null }).expect(200);
    expect(store.tables.it_assets[0].use_for).toBeNull();
  });
});
