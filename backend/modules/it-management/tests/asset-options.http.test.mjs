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

  test('Model accepts free text while Brand still uses saved options', async () => {
    const brand = { ...purpose, name: 'Dell' };
    const saveBrands = (brands, version = null) => call('put', '/brands', { branch_id: branchId, version, brands });
    const models = [{ ...purpose, name: 'Precision 3591' }];
    const saveModels = (models, version = null) =>
      call('put', '/branch-models', { branch_id: branchId, version, models });
    const readModels = () => call('get', `/branch-models?branchId=${branchId}`);
    await call('get', `/branch-models?branchId=${randomUUID()}`).expect(403);
    expect((await readModels().expect(200)).body.data.models).toEqual([]);
    await create({ branch_model: models[0].name }).expect(201);
    await create({ brand: brand.name }).expect(400);
    const savedBrands = await saveBrands([brand]).expect(200);
    expect((await call('get', `/brands?branchId=${branchId}`).expect(200)).body.data.brands).toEqual([brand]);
    const saved = await saveModels(models).expect(200);
    expect((await readModels().expect(200)).body.data.models).toEqual(models);

    const specs = 'Intel Core Ultra 7\n32 GB RAM';
    const model = 'Latitude 7450';
    const created = await create({ brand: brand.name, branch_model: `  ${model}  `, specs }).expect(201);
    const assetPath = `/${created.body.data.id}`;
    expect((await call('get', `${assetPath}/details`).expect(200)).body.data).toMatchObject({
      brand: brand.name,
      branch_model: model,
      specs,
    });
    const renamed = await saveModels([{ ...models[0], name: 'Precision' }], saved.body.data.version).expect(200);
    await saveModels([], saved.body.data.version).expect(409);
    await saveModels([], renamed.body.data.version).expect(200);
    await create({ branch_model: models[0].name }).expect(201);
    await saveBrands([], savedBrands.body.data.version).expect(200);
    await create({ brand: brand.name }).expect(400);
    const updated = await call('put', assetPath, { brand: brand.name, branch_model: 'Latitude 7650', specs: '16 GB RAM' }).expect(200);
    expect(updated.body.data).toMatchObject({ brand: brand.name, branch_model: 'Latitude 7650', specs: '16 GB RAM' });
    const cleared = await call('put', assetPath, { brand: null, branch_model: null, specs: null }).expect(200);
    expect(cleared.body.data).toMatchObject({ brand: null, branch_model: null, specs: null });
  });

  test('Use For has no built-in options and CRUD persists names, remarks and deletions', async () => {
    expect((await read().expect(200)).body.data).toEqual({ version: null, purposes: [] });
    const added = await save([purpose]).expect(200);
    expect((await read().expect(200)).body.data.purposes).toEqual([purpose]);
    const edited = await save([{ ...purpose, name: 'Renamed', remark: 'Updated' }], added.body.data.version).expect(200);
    expect(edited.body.data.purposes[0]).toMatchObject({ name: 'Renamed', remark: 'Updated' });
    await save([], edited.body.data.version).expect(200);
    expect((await read().expect(200)).body.data.purposes).toEqual([]);
  });
  test('Use For and Brand settings are shared across business units for asset managers and reject unauthorized users', async () => {
    await request(app).get(`${prefix}/it/assets/purposes`).expect(401);
    await request(app).put(`${prefix}/it/assets/purposes`).send({}).expect(401);
    const otherBranch = randomUUID();
    const otherUser = randomUUID();
    store.tables.branches.push({ id: otherBranch, name: 'PINEX', deleted_at: null });
    store.tables.employees.push({ id: otherUser, email: 'bu2@example.invalid', branch_id: otherBranch, role: 'STAFF', deleted_at: null, status: 'active' });
    store.tables.user_role_assignments.push({
      user_id: otherUser,
      email: 'bu2@example.invalid',
      deleted_at: null,
      app_roles: { name: 'IT Manager', branch_id: otherBranch, is_admin: false, allowed_modules: ['it-management'] },
    });
    const otherToken = (await tokenService.createSession({ id: otherUser, email: 'bu2@example.invalid' })).accessToken;
    const brand = { id: 'dell', name: 'Dell', remark: 'Global brand', status: 'Active' };

    const savedPurpose = await save([purpose]).expect(200);
    const savedBrand = await call('put', '/brands', { version: null, brands: [brand] }).expect(200);
    expect((await request(app).get(`${prefix}/it/assets/purposes?branchId=${otherBranch}`).auth(otherToken, { type: 'bearer' }).expect(200)).body.data.purposes).toEqual([purpose]);
    expect((await request(app).get(`${prefix}/it/assets/brands`).auth(otherToken, { type: 'bearer' }).expect(200)).body.data.brands).toEqual([brand]);

    const bu2Asset = await request(app).post(`${prefix}/it/assets`).auth(otherToken, { type: 'bearer' }).send({
      branch_id: otherBranch,
      category: 'Laptop',
      name: 'BU2 Laptop',
      use_for: purpose.name,
      brand: brand.name,
    }).expect(201);
    expect(bu2Asset.body.data).toMatchObject({ use_for: purpose.name, brand: brand.name });

    const employeeUser = randomUUID();
    store.tables.user_role_assignments.push({
      user_id: employeeUser,
      email: 'emp@example.invalid',
      deleted_at: null,
      app_roles: { name: 'Employee', category: 'employee', branch_id: otherBranch, is_admin: false, allowed_modules: ['it-management'] },
    });
    const empToken = (await tokenService.createSession({ id: employeeUser, email: 'emp@example.invalid' })).accessToken;
    await request(app).get(`${prefix}/it/assets/purposes`).auth(empToken, { type: 'bearer' }).expect(403);
    await request(app).put(`${prefix}/it/assets/brands`).auth(empToken, { type: 'bearer' }).send({ version: savedBrand.body.data.version, brands: [] }).expect(403);

    expect(savedPurpose.body.data.purposes).toEqual([purpose]);
  });

  test('legacy branch-scoped settings merge cleanly across all business units before first shared save', async () => {
    const bu2 = randomUUID();
    store.tables.system_settings.push(
      { key: `it_asset_purposes:${branchId}`, value: JSON.stringify({ version: 'v-bu1', purposes: [{ id: 'p1', name: 'Office Work', status: 'Active' }] }) },
      { key: `it_asset_purposes:${bu2}`, value: JSON.stringify({ version: 'v-bu2', purposes: [{ id: 'p2', name: 'Field Work', status: 'Active' }, { id: 'p1-dup', name: 'Office Work', status: 'Active' }] }) },
    );
    const loaded = await call('get', '/purposes').expect(200);
    expect(loaded.body.data.purposes.map(item => item.name).sort()).toEqual(['Field Work', 'Office Work']);
    const saved = await call('put', '/purposes', {
      version: loaded.body.data.version,
      purposes: [...loaded.body.data.purposes, { id: 'p3', name: 'Shared Lab', status: 'Active' }],
    }).expect(200);
    expect(saved.body.data.purposes).toHaveLength(3);
    expect(store.tables.system_settings.some(row => row.key === 'it_asset_purposes')).toBe(true);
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
