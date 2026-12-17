import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import express from 'express';
import request from 'supertest';

// Each script runs in its own process. Supply the database fixture before importing routers.
const branch = randomUUID();
const other = randomUUID();
const roles = new Map();
const staff = { name: 'IT Operator', category: 'technical', is_admin: false, branch_id: branch, allowed_modules: ['it-management'] };
const admin = { ...staff, is_admin: true, category: 'admin' };
globalThis.prisma = {
    user_role_assignments: {
        findFirst: async ({ where }) => ({ app_roles: roles.get(where.OR[0].user_id) }),
    },
    employees: { findFirst: async () => ({ id: randomUUID(), branch_id: other }) },
    it_asset_statuses: { findMany: async () => [] },
    it_asset_assignments: { findMany: async () => [] },
    it_assets: { findMany: async () => [] },
};
const { requireAssetSettingsWrite, getAssetAccess } = await import('../modules/it-management/assets/services/it-asset-access.ts');
const { itAssetRoutes } = await import('../modules/it-management/assets/routes/it-asset.routes.ts');
const { assetAssignmentRoutes } = await import('../modules/it-management/assets/routes/asset-assignments.routes.ts');
const { assetReturnRoutes } = await import('../modules/it-management/assets/routes/asset-returns.routes.ts');
const { assetTransferRoutes } = await import('../modules/it-management/assets/routes/asset-transfers.routes.ts');
const { approvalFlowRoutes } = await import('../modules/approval-flows/approval-flow.routes.ts');
const { errorHandler } = await import('../middleware/error/error.middleware.ts');

function identity(role, branchId) {
    const id = randomUUID();
    roles.set(id, role);
    return { id, employeeId: randomUUID(), branchId };
}

function api(user) {
    const app = express();
    app.use(express.json());
    if (user) app.use((req, _res, next) => { req.user = user; next(); });
    app.use('/assignments', assetAssignmentRoutes);
    app.use('/returns', assetReturnRoutes);
    app.use('/transfers', assetTransferRoutes);
    app.use('/assets', itAssetRoutes);
    app.use('/approval', approvalFlowRoutes);
    app.use(errorHandler);
    return request(app);
}

test('inventory requires authentication and excludes employee-only roles', async () => {
    await api().get('/assets/statuses').expect(401);
    await api(identity({ ...staff, category: 'employee' })).get('/assets/statuses').expect(403);
});

test('role labels cannot grant administrator rights', async () => {
    const user = identity({ ...staff, category: 'super_admin', name: 'Super Admin' });
    const access = await getAssetAccess({ user });
    assert.equal(access.isAdmin, false);
    assert.equal(access.isSuperAdmin, false);
    await api(user).post('/assets/statuses').send({}).expect(403);
    await api(user).get('/assignments').query({ branchId: other }).expect(403);
});

test('wildcard grants require a branch and respect the employee branch fallback', async () => {
    const role = { ...staff, allowed_modules: ['*'], branch_id: null };
    const unscoped = api(identity(role));
    await unscoped.get('/assets/statuses').expect(403);
    await unscoped.get('/assets/catalog').expect(403);
    const scoped = api(identity(role, branch));
    await scoped.get('/assets/statuses').expect(200);
    await scoped.get('/assets/catalog').query({ branchId: other }).expect(403);
    await scoped.get('/assignments').query({ branchId: other }).expect(403);
});

test('branch administrators can manage only their own branch settings', async () => {
    const user = identity({ ...admin, name: 'Super Admin' }, other);
    await requireAssetSettingsWrite({ user }, branch);
    await assert.rejects(requireAssetSettingsWrite({ user }, other), { statusCode: 403 });
    await api(user).post('/assets/statuses').send({}).expect(403);
    await api(user).get('/assignments').query({ branchId: other }).expect(403);
});

test('global administrators retain company-wide and branch authority', async () => {
    const user = identity({ ...admin, branch_id: null }, branch);
    const access = await requireAssetSettingsWrite({ user });
    assert.equal(access.global, true);
    await requireAssetSettingsWrite({ user }, other);
    await api(user).get('/assets/catalog').query({ branchId: other }).expect(200);
});

test('chairperson access is read-only and operators cannot change branch settings', async () => {
    const chair = api(identity({ ...staff, category: 'chairperson' }));
    await chair.get('/assets/statuses').expect(200);
    await chair.post('/assets/statuses').send({}).expect(403);
    await assert.rejects(requireAssetSettingsWrite({ user: identity(staff) }, branch), { statusCode: 403 });
});

for (const module of ['asset_purchase', 'asset_repair']) {
    test(module + ' preview respects branch scope', async () => {
        await api(identity(admin)).get('/approval/preview').query({ module, employeeId: randomUUID() }).expect(403);
    });
}

const inventoryId = randomUUID();
const inventory = {
    id: inventoryId, name: 'Monitor', branch_id: branch, status: 'inventory',
    employee_id: null, employees: null, asset_status_id: null, deleted_at: null,
};
const inventoryPath = '/assets/' + inventoryId;
const newAsset = { name: 'Monitor', branch_id: branch, asset_tag: 'MON-1' };

function inventoryFixture(t, current = inventory, configure = () => {}) {
    const events = [];
    const db = globalThis.prisma;
    let saved = current;
    const tx = {
        it_assets: {
            findFirst: async ({ where }) => where.id === inventoryId ? current : null,
            create: async ({ data }) => ({ ...data, id: randomUUID() }),
            updateMany: async ({ where, data }) => {
                assert.equal(where.branch_id, current.branch_id);
                assert.equal(where.employee_id, current.employee_id);
                assert.equal(where.deleted_at, null);
                saved = { ...current, ...data };
                return { count: 1 };
            },
            findUniqueOrThrow: async () => saved,
        },
        employees: { findFirst: async ({ where }) => ({ id: where.id, branch_id: other, status: 'active' }) },
        branches: {
            findFirst: async ({ where }) => {
                assert.equal(where.status, 'active');
                return where.id === branch ? { id: branch } : null;
            },
            findUnique: async () => ({ name: 'Office' }),
        },
        audit_logs: { create: async ({ data }) => { events.push(data); return data; } },
        system_settings: { findUnique: async () => null, findMany: async () => [] },
    };
    configure(tx);
    db.it_assets.findFirst = async () => inventory;
    db.$transaction = async callback => callback(tx);
    t.after(() => {
        delete db.it_assets.findFirst;
        delete db.$transaction;
    });
    return events;
}

test('inventory create, import, update and soft delete record the signed-in operator', async t => {
    const user = identity(staff);
    const client = api(user);
    const events = inventoryFixture(t);
    await client.post('/assets').send(newAsset).expect(201);
    await client.post('/assets/import').send({ branch_id: branch, assets: [{ name: 'Laptop', asset_tag: 'L-1' }] }).expect(201);
    await client.patch(inventoryPath).send({ name: 'Desk monitor' }).expect(200);
    const deleted = await client.delete(inventoryPath).expect(200);
    assert.equal(deleted.body.data.deleted_by, user.id);
    assert.deepEqual(events.map(event => event.action), ['Created', 'Created', 'Updated', 'Deleted']);
    assert.ok(events.every(event => event.actor_name === user.id && event.branch_id === branch));
});

test('inventory operations reject a different branch and recipient', async t => {
    const events = inventoryFixture(t);
    const client = api(identity(staff));
    await client.post('/assets').send({ ...newAsset, branch_id: other }).expect(403);
    await client.post('/assets/import').send({ branch_id: other, assets: [{ name: 'Laptop' }] }).expect(403);
    await client.patch(inventoryPath).send({ branch_id: other }).expect(403);
    await client.post('/assets').send({ ...newAsset, employee_id: randomUUID() }).expect(403);
    await client.patch(inventoryPath).send({ employee_id: randomUUID() }).expect(403);
    const outsider = api(identity({ ...staff, branch_id: other }));
    await outsider.get(inventoryPath).expect(403);
    await outsider.delete(inventoryPath).expect(403);
    assert.deepEqual(events, []);
});

test('inventory cannot be edited or deleted after a concurrent branch change', async t => {
    const events = inventoryFixture(t, { ...inventory, branch_id: other });
    const client = api(identity(staff));
    await client.patch(inventoryPath).send({ name: 'Edit' }).expect(409);
    await client.delete(inventoryPath).expect(409);
    assert.deepEqual(events, []);
});

test('assigned assets require a return before deletion', async t => {
    const events = inventoryFixture(t, { ...inventory, employee_id: randomUUID(), status: 'active' });
    await api(identity(staff)).delete(inventoryPath).expect(409);
    assert.deepEqual(events, []);
});

test('inventory routes reject malformed updates, external files and inactive target branches', async t => {
    const client = api(identity(staff));
    const events = inventoryFixture(t);
    await client.patch('/assets/invalid').send({ name: 'New' }).expect(400);
    await client.patch(inventoryPath).send({}).expect(400);
    await client.patch(inventoryPath).send({ deleted_by: 'caller' }).expect(400);
    await client.post('/assets').send({ ...newAsset, photo_url: 'https://files.invalid/photo.png' }).expect(400);
    await client.patch(inventoryPath).send({ attachments: [42] }).expect(400);
    await client.post('/assets/import').send({ branch_id: branch, assets: [
        { name: 'Laptop', attachments: [{ name: 'Document', url: 'https://files.invalid/report' }] },
    ] }).expect(400);
    await api(identity({ ...admin, branch_id: null })).post('/assets').send({ ...newAsset, branch_id: other }).expect(400);
    assert.deepEqual(events, []);
});

test('only the uploader can attach pending inventory files, and keys must match URLs', async t => {
    const { storageService } = await import('../shared/storage/storage.service.ts');
    const user = identity(staff);
    const client = api(user);
    const events = inventoryFixture(t);
    const key = 'private/assets/pending/documents/manual.pdf';
    const file = { name: 'manual.pdf', url: 'https://storage.test/' + key, key, size: 20, type: 'application/pdf' };
    t.mock.method(storageService, 'keyFromPublicUrl', url => new URL(url).pathname.slice(1));
    t.mock.method(storageService, 'getObjectMetadata', async () => ({ 'uploaded-by': user.id }));
    await client.patch(inventoryPath).send({ attachments: [file] }).expect(200);
    await client.patch(inventoryPath).send({ attachments: [{ ...file, key: 'different' }] }).expect(400);
    await client.patch(inventoryPath).send({ photo_url: file.url }).expect(400);
    await api(identity(staff)).patch(inventoryPath).send({ attachments: [file] }).expect(403);
    assert.equal(events.length, 1);
});

const recipient = randomUUID();
const assignment = {
    asset_id: inventoryId, date: '2026-12-17', remark: 'Handover',
    assign_for: 'Full Day', to_date_never: true, to_date: null,
};
const returning = {
    employee_id: recipient, date: assignment.date, remark: 'Return',
    assets: [{ asset_id: inventoryId, expected_assignment_id: null }],
};
const transfer = {
    asset_id: inventoryId, type_id: 'transfer-bu', effective_date: assignment.date,
    branch_id: branch, site: 'Second office', expected_branch_id: branch,
};

function movementFixture(t, { current = inventory, employeeBranch = branch, sourceBranch = branch } = {}) {
    const employee = { id: recipient, branch_id: branch, status: 'active' };
    t.mock.method(globalThis.prisma.employees, 'findFirst', async () => employee);
    return inventoryFixture(t, current, tx => {
        tx.employees.findFirst = async () => ({ ...employee, branch_id: employeeBranch });
        tx.it_assets.findMany = async () => [{ ...current, asset_tag: 'MON-1' }];
        tx.it_asset_assignments = {
            findFirst: async () => null, findUnique: async () => null, findMany: async () => [],
            upsert: async ({ create }) => create,
        };
        tx.audit_logs.findMany = async () => [];
        tx.audit_logs.findFirst = async ({ where }) => ({
            id: where.id, branch_id: branch, entity_id: inventoryId, action: 'Status Change',
            metadata: {
                status_type: 'Transfer BU', status_type_id: transfer.type_id, effective_date: transfer.effective_date,
                from_branch_id: sourceBranch, to_branch_id: branch, to_site: transfer.site,
            },
        });
        tx.branches.findMany = async () => [{ id: branch, name: 'Office' }];
        tx.work_locations = { findFirst: async ({ where }) => where.branch_id === branch && where.name === transfer.site ? { id: 'site' } : null };
    });
}

test('a recipient moving out of scope stops both ID and tag assignments', async t => {
    const events = movementFixture(t, { employeeBranch: other });
    const client = api(identity(staff));
    await client.post('/assignments').send({ employee_id: recipient, assignments: [assignment] }).expect(403);
    await client.post('/assignments').send({ employee_id: recipient, asset_tags: ['MON-1'] }).expect(403);
    assert.deepEqual(events, []);
});

test('an authorized handover records the recipient and signed-in operator', async t => {
    const events = movementFixture(t);
    const user = identity(staff);
    await api(user).post('/assignments').send({ employee_id: recipient, assignments: [assignment] }).expect(200);
    assert.equal(events[0].action, 'Assigned');
    assert.equal(events[0].metadata.employee_id, recipient);
    assert.equal(events[0].actor_name, user.id);
});

test('a return rejects stale cycle IDs and allows a legacy holding with no cycle', async t => {
    const events = movementFixture(t, { current: { ...inventory, employee_id: recipient, status: 'active' } });
    const client = api(identity(staff));
    await client.post('/returns').send({
        ...returning, assets: [{ asset_id: inventoryId, expected_assignment_id: randomUUID() }],
    }).expect(409);
    assert.deepEqual(events, []);
    await client.post('/returns').send(returning).expect(200);
    assert.equal(events[0].action, 'Returned');
});

test('transfer requires an authorized branch, the expected source and an existing destination site', async t => {
    const events = movementFixture(t);
    const client = api(identity(staff));
    await client.post('/transfers').send({ ...transfer, branch_id: other }).expect(403);
    await client.post('/transfers').send({ ...transfer, expected_branch_id: other }).expect(409);
    await client.post('/transfers').send({ ...transfer, site: 'Unknown' }).expect(400);
    assert.deepEqual(events, []);
    await client.post('/transfers').send(transfer).expect(200);
    assert.equal(events[0].action, 'Status Change');
});

test('destination-only administrators cannot correct or delete a cross-branch transfer', async t => {
    const events = movementFixture(t, { sourceBranch: other });
    const client = api(identity(admin));
    const id = randomUUID();
    await client.patch('/transfers/' + id).send({ expected_revision: id, remark: 'Correction' }).expect(403);
    await client.delete('/transfers/' + id).expect(403);
    assert.deepEqual(events, []);
});

test('external attachments are refused for assignments, returns and transfers', async t => {
    const events = movementFixture(t);
    const client = api(identity(staff));
    const attachments = [{ name: 'Record', url: 'https://files.invalid/external.pdf' }];
    await client.post('/assignments').send({ employee_id: recipient, assignments: [{ ...assignment, attachments }] }).expect(400);
    await client.post('/returns').send({ ...returning, attachments }).expect(400);
    await client.post('/transfers').send({ ...transfer, attachments }).expect(400);
    assert.deepEqual(events, []);
});

test('assignment corrections and force deletion require access to the current asset branch', async t => {
    const eventId = randomUUID();
    const events = inventoryFixture(t, { ...inventory, branch_id: other }, tx => {
        tx.it_asset_assignments = { findUnique: async () => ({ assignment_event_id: eventId }) };
        tx.audit_logs.findFirst = async () => ({
            id: eventId, branch_id: branch, entity_id: inventoryId, action: 'Assigned',
            metadata: { employee_id: recipient },
        });
    });
    const client = api(identity(admin));
    const path = '/assignments/' + randomUUID();
    await client.patch(path).send({ expected_revision: eventId, remark: 'Correction' }).expect(403);
    await client.delete(path).send({ expected_revision: eventId, force: true }).expect(403);
    assert.deepEqual(events, []);
});

test('a pending assignment attachment belongs to the uploader and cannot be reused as transfer evidence', async t => {
    const { storageService } = await import('../shared/storage/storage.service.ts');
    const user = identity(staff);
    const events = movementFixture(t);
    const attachments = [{ name: 'Receipt', url: 'https://storage.test/private/assets/pending/assignments/receipt.pdf' }];
    t.mock.method(storageService, 'keyFromPublicUrl', url => new URL(url).pathname.slice(1));
    t.mock.method(storageService, 'getObjectMetadata', async () => ({ 'uploaded-by': user.id }));
    const body = { employee_id: recipient, assignments: [{ ...assignment, attachments }] };
    await api(identity(staff)).post('/assignments').send(body).expect(403);
    await api(user).post('/transfers').send({ ...transfer, attachments }).expect(400);
    await api(user).post('/assignments').send(body).expect(200);
    assert.equal(events.length, 1);
});
