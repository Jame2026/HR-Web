import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/asset_tagging_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const branchId = randomUUID(),
    employeeId = randomUUID();
let token;
const settings = { propertyOf: 'OPS', taggingMode: 'Auto', prefix: 'TT', tagSegment: 'Tag', sequenceNumber: '0001' };
afterAll(() => cacheService.clear());
beforeEach(async () => {
    store.reset();
    cacheService.clear();
    const email = 'tagging@example.invalid';
    store.tables.employees.push({
        id: employeeId,
        email,
        branch_id: branchId,
        role: 'STAFF',
        deleted_at: null,
        status: 'active',
    });
    store.tables.branches.push({ id: branchId, name: 'OPS', deleted_at: null });
    store.tables.user_role_assignments.push({
        user_id: employeeId,
        email,
        deleted_at: null,
        app_roles: {
            name: 'IT Manager',
            branch_id: branchId,
            is_admin: false,
            allowed_modules: ['it_management', 'it-management'],
        },
    });
    token = (await tokenService.createSession({ id: employeeId, email })).accessToken;
    const categories = ['Laptop', 'Desktop'].map((name) => ({
        id: name,
        name,
        subType: 'Hardware',
        tag: name === 'Laptop' ? 'LAP-SET' : 'DESK-SET',
        trackingBadges: [],
        keywords: [],
        trackTagging: true,
        trackSerialNumber: false,
        trackWarranty: false,
        manageQuantity: true,
    }));
    store.tables.system_settings.push({
        key: `it_asset_categories:${branchId}`,
        value: JSON.stringify({ version: randomUUID(), categories }),
    });
});

describe.each(['/api', '/api/v1'])('%s category tag numbering', (prefix) => {
    const call = (method, path, body) =>
        request(app)[method](`${prefix}/it/assets${path}`).auth(token, { type: 'bearer' }).send(body);
    const save = (overrides = {}, version = null) =>
        call('put', '/tagging', { branch_id: branchId, version, settings: { ...settings, ...overrides } });
    const create = (overrides = {}) =>
        call('post', '', { name: 'Unit', branch_id: branchId, category: 'Laptop', ...overrides });
    const preview = (category) => call('get', `/tagging?${new URLSearchParams({ branchId, category })}`);

    test('settings and previews require authentication and business unit access', async () => {
        await request(app).get(`${prefix}/it/assets/tagging?branchId=${branchId}`).expect(401);
        await request(app).put(`${prefix}/it/assets/tagging`).send({}).expect(401);
        const foreign = randomUUID();
        await call('get', `/tagging?branchId=${foreign}&category=Laptop`).expect(403);
        await call('put', '/tagging', { branch_id: foreign, version: null, settings }).expect(403);
    });
    test('category previews retain their numbering and existing inventory tags are preserved', async () => {
        await save().expect(200);
        for (let i = 0; i < 2; i++)
            expect((await preview('Laptop').expect(200)).body.data.nextTag).toBe('TT-LAP-SET-0001');
        expect((await preview('Desktop').expect(200)).body.data.nextTag).toBe('TT-DESK-SET-0001');
        expect((await create({ asset_tag: 'EXISTING-001' }).expect(201)).body.data.asset_tag).toBe('EXISTING-001');
        expect((await create().expect(201)).body.data.asset_tag).toBe('TT-LAP-SET-0001');
    });
    test('None omits the category segment and bulk units receive separate IDs', async () => {
        await save({ tagSegment: 'None', sequenceNumber: '0042' }).expect(200);
        await create({ quantity: 3 }).expect(201);
        expect(store.tables.it_assets.map((asset) => asset.asset_tag)).toEqual(['TT-0042', 'TT-0043', 'TT-0044']);
        expect((await create({ category: 'Desktop' }).expect(201)).body.data.asset_tag).toBe('TT-0045');
    });
    test.each(['Tag', 'None'])('categories without a tag keep preview and saved IDs empty (%s)', async (tagSegment) => {
        await save({ tagSegment }).expect(200);
        const row = store.tables.system_settings.find((item) => item.key === `it_asset_categories:${branchId}`);
        const config = JSON.parse(row.value);
        delete config.categories[0].tag;
        row.value = JSON.stringify(config);
        expect((await preview('Laptop').expect(200)).body.data.nextTag).toBeNull();
        expect((await create().expect(201)).body.data.asset_tag).toBeNull();
        config.categories[0].tag = '   ';
        row.value = JSON.stringify(config);
        expect((await preview('Laptop').expect(200)).body.data.nextTag).toBeNull();
        expect(store.tables.system_settings.some((item) => item.key.startsWith('it_asset_tag_sequence:'))).toBe(false);
        expect((await preview('Desktop').expect(200)).body.data.nextTag).toBe(
            tagSegment === 'Tag' ? 'TT-DESK-SET-0001' : 'TT-0001',
        );
    });
    test('allocation skips existing tags including deleted units and never reuses a counter', async () => {
        await save().expect(200);
        store.tables.it_assets.push({
            id: randomUUID(),
            branch_id: branchId,
            asset_tag: 'tt-lap-set-0099',
            deleted_at: new Date(),
        });
        const saved = await create().expect(201);
        expect(saved.body.data.asset_tag).toBe('TT-LAP-SET-0100');
        store.tables.it_assets.length = 0;
        expect((await create().expect(201)).body.data.asset_tag).toBe('TT-LAP-SET-0101');
    });
    test('manual tags remain editable and duplicates are rejected', async () => {
        await save({ taggingMode: 'Manual' }).expect(200);
        const saved = await create({ asset_tag: 'CUSTOM-1' }).expect(201);
        await create({ asset_tag: 'custom-1' }).expect(400);
        await call('put', `/${saved.body.data.id}`, { asset_tag: 'CUSTOM-2' }).expect(200);
        expect(store.tables.it_assets[0].asset_tag).toBe('CUSTOM-2');
    });
    test('auto edits preserve existing IDs including untagged legacy assets', async () => {
        await save().expect(200);
        const saved = await create().expect(201);
        await call('put', `/${saved.body.data.id}`, {
            category: 'Desktop',
            asset_tag: saved.body.data.asset_tag,
        }).expect(200);
        expect(store.tables.it_assets[0].asset_tag).toBe('TT-LAP-SET-0001');
        await call('put', `/${saved.body.data.id}`, { asset_tag: 'EXISTING-001' }).expect(200);
        expect(store.tables.it_assets[0].asset_tag).toBe('EXISTING-001');
        store.tables.it_assets[0].asset_tag = null;
        await call('put', `/${saved.body.data.id}`, { name: 'Legacy edit', asset_tag: '' }).expect(200);
        expect(store.tables.it_assets[0].asset_tag || null).toBeNull();
    });
    test('inventory manual tags stay unique without saved category settings', async () => {
        store.tables.system_settings = store.tables.system_settings.filter(
            (row) => row.key !== `it_asset_categories:${branchId}`,
        );
        const first = await create({ asset_tag: 'OPS-0010' }).expect(201);
        await create({ asset_tag: 'ops-0010' }).expect(400);
        const second = await create({ asset_tag: 'OPS-0011' }).expect(201);
        await call('put', `/${second.body.data.id}`, { asset_tag: 'ops-0010' }).expect(400);
        await call('put', `/${first.body.data.id}`, { asset_tag: 'OPS-0010' }).expect(200);
    });
    test('settings reject stale writes and invalid sequence values', async () => {
        const saved = await save().expect(200);
        await save({ prefix: 'OTHER' }).expect(409);
        for (const sequenceNumber of ['0000', '-1', 'text', '12345678901'])
            await save({ sequenceNumber }, saved.body.data.version).expect(400);
        await save({ prefix: 'OTHER' }, saved.body.data.version).expect(200);
    });
    test('category tags and numbering settings save atomically and reject stale or invalid changes', async () => {
        const saved = await save().expect(200);
        const row = store.tables.system_settings.find((item) => item.key === `it_asset_categories:${branchId}`);
        const current = JSON.parse(row.value);
        const categories = current.categories.map((category) => ({ ...category, tag: 'NEW' }));
        const combined = (tagging) =>
            call('put', '/categories', { branch_id: branchId, version: current.version, categories, tagging });
        await combined({ version: null, settings }).expect(409);
        expect(JSON.parse(row.value).categories[0].tag).toBe('LAP-SET');
        await combined({
            version: saved.body.data.version,
            settings: { ...settings, sequenceNumber: 'invalid' },
        }).expect(400);
        expect(JSON.parse(row.value).categories[0].tag).toBe('LAP-SET');
        await combined({ version: saved.body.data.version, settings: { ...settings, prefix: 'OPS' } }).expect(200);
        expect((await preview('Laptop').expect(200)).body.data.nextTag).toBe('OPS-NEW-0001');
    });
    test('failed asset creation rolls back number allocation with the asset', async () => {
        await save().expect(200);
        store.prisma.audit_logs.create.mockRejectedValueOnce(new Error('Injected audit failure'));
        await create().expect(500);
        expect(store.tables.it_assets).toHaveLength(0);
        expect((await create().expect(201)).body.data.asset_tag).toBe('TT-LAP-SET-0001');
    });
});
