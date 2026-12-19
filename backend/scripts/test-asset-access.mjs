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

function workflowFixture(t, { kind = 'purchase', status = 'pending_approval', approvalStatus = 'pending', legacy = false } = {}) {
    const creator = identity(staff);
    const reviewer = identity(staff);
    const cc = identity(staff);
    const person = user => ({ employeeId: user.employeeId, userIds: [user.id], name: 'Reviewer' });
    const row = {
        id: randomUUID(), kind, status, revision: randomUUID(), created_by: creator.id, employee_id: creator.employeeId,
        branch_id: branch, quantity: 1, category_id: 'equipment', category_name: 'Equipment',
        estimated_cost: 100, currency: 'USD', history: [], asset_id: kind === 'repair' ? inventoryId : undefined,
        bu_user_id: legacy ? reviewer.id : '', finance_user_id: legacy ? cc.id : '',
        approval_instance_id: legacy ? undefined : randomUUID(),
    };
    const approval = {
        id: row.approval_instance_id, request_id: row.id, module: 'asset_' + kind,
        branch_id: branch, employee_id: creator.employeeId, requester_user_ids: [creator.id],
        participant_user_ids: [reviewer.id, cc.id], status: approvalStatus, version: 1, decisions: [],
        flow_snapshot: { name: 'Equipment', stages: [
            { number: 1, mode: 'OR', groups: [[person(reviewer)]] },
            { number: 2, mode: 'CC', groups: [[person(cc)]] },
        ] },
    };
    const record = { id: row.id, branch_id: branch, employee_id: creator.employeeId, value: JSON.stringify(row) };
    const writes = [];
    const db = globalThis.prisma;
    const transaction = {
        it_asset_requests: {
            findUnique: async () => record,
            findMany: async () => [record],
            updateMany: async ({ where, data }) => {
                assert.equal(where.value, record.value);
                writes.push(JSON.parse(data.value));
                return { count: 1 };
            },
        },
        approval_instances: {
            findUnique: async () => legacy ? null : approval,
            findMany: async () => legacy ? [] : [approval],
            updateMany: async ({ where }) => {
                assert.equal(where.version, approval.version);
                return { count: 1 };
            },
        },
        users: { findUnique: async ({ where }) => ({ id: where.id }) },
        employees: { findFirst: async ({ where }) => ({ id: where.id }) },
        user_role_assignments: {
            findFirst: async ({ where }) => ({ app_roles: roles.get(where.user_id ?? where.OR[0].user_id) }),
        },
        notifications: { create: async () => ({}), createMany: async () => ({ count: 1 }) },
        branches: { findFirst: async () => ({ id: branch }) },
        system_settings: {
            findUnique: async () => ({ value: JSON.stringify({ categories: [{ id: 'equipment', name: 'Equipment' }] }) }),
            findMany: async () => [],
        },
        work_locations: { findMany: async () => [{ name: 'Office' }] },
    };
    db.it_asset_requests = transaction.it_asset_requests;
    db.approval_instances = transaction.approval_instances;
    db.system_settings = transaction.system_settings;
    db.$transaction = async callback => callback(transaction);
    t.after(() => {
        delete db.it_asset_requests;
        delete db.approval_instances;
        delete db.system_settings;
        delete db.$transaction;
    });
    function decide(user, action, extra = {}) {
        return api(user).post('/assets/requests/' + row.id + '/decisions')
            .send({ action, expected_revision: row.revision, remark: 'Reviewed', ...extra });
    }
    return { row, approval, reviewer, creator, cc, decide, writes, transaction };
}

for (const kind of ['purchase', 'repair']) {
    test(kind + ' approval requires the assigned login, employee and current revision', async t => {
        const { creator, reviewer, cc, decide, writes } = workflowFixture(t, { kind });
        await decide(creator, 'approve').expect(403);
        await decide(cc, 'approve').expect(403);
        await decide(identity(admin), 'reject').expect(403);
        const relinked = { ...reviewer, employeeId: randomUUID() };
        await decide(relinked, 'approve').expect(403);
        const list = await api(relinked).get('/assets/requests').expect(200);
        assert.deepEqual(list.body.data[0].actions, []);
        await decide(reviewer, 'approve', { expected_revision: randomUUID() }).expect(409);
        assert.equal(writes.length, 0);
        await decide(reviewer, 'approve').expect(200);
        assert.equal(writes[0].status, 'approved');
        assert.equal(writes[0].history[0].actor_id, reviewer.id);
    });

    test(kind + ' fulfillment requires matching branch and completed approval', async t => {
        const { decide, approval, writes } = workflowFixture(t, { kind, status: 'approved' });
        const action = kind === 'purchase' ? 'mark_purchased' : 'start_repair';
        await decide(identity({ ...staff, branch_id: other }), action).expect(403);
        await decide(identity(staff), action).expect(409);
        approval.status = 'approved';
        approval.branch_id = other;
        await decide(identity(staff), action).expect(409);
        assert.equal(writes.length, 0);
    });
}

test('legacy BU approval requires an independent reviewer and advances to Finance', async t => {
    const { reviewer, creator, cc, decide, writes } = workflowFixture(t, { legacy: true, status: 'pending_bu' });
    await decide(cc, 'approve').expect(403);
    await decide({ ...reviewer, employeeId: creator.employeeId }, 'approve').expect(403);
    await decide(reviewer, 'approve').expect(200);
    assert.equal(writes[0].status, 'pending_finance');
});

test('purchase receipt enforces the approved cost, currency, location and photo', async t => {
    const { decide, writes } = workflowFixture(t, { status: 'purchased', approvalStatus: 'approved' });
    const unit = { name: 'Monitor', price: 100, price_currency: 'USD', condition: 'New', site: 'Office' };
    for (const changes of [{ price: 101 }, { price_currency: 'EUR' }, { site: 'Other' }, { photo_url: 'https://files.invalid/photo' }]) {
        await decide(identity(staff), 'receive', { assets: [{ ...unit, ...changes }] }).expect(400);
    }
    assert.equal(writes.length, 0);
});

test('repair completion requires actual cost within budget and a condition', async t => {
    const { decide, writes } = workflowFixture(t, { kind: 'repair', status: 'in_repair', approvalStatus: 'approved' });
    await decide(identity(staff), 'complete_repair', { actual_cost: 50 }).expect(400);
    await decide(identity(staff), 'complete_repair', { actual_cost: 101, condition: 'Good' }).expect(400);
    assert.equal(writes.length, 0);
});

test('request creation rejects external attachments and unauthorized branches', async () => {
    const client = api(identity(staff));
    const input = { kind: 'repair', branch_id: branch, asset_id: inventoryId, quantity: 1,
        reason: 'Repair', estimated_cost: 20, currency: 'USD', required_date: null };
    await client.post('/assets/requests').send({ ...input, branch_id: other }).expect(403);
    await client.post('/assets/requests').send({ ...input, attachments: [
        { name: 'Report', url: 'https://files.invalid/report.pdf' },
    ] }).expect(400);
});

test('approved receipt records the inventory and actual cost in the request transaction', async t => {
    const { itAssetService } = await import('../modules/it-management/assets/services/it-asset.service.ts');
    const { decide, writes, transaction } = workflowFixture(t, { status: 'purchased', approvalStatus: 'approved' });
    t.mock.method(itAssetService, 'receiveApprovedPurchase', async (tx, branchId, category) => {
        assert.equal(tx, transaction);
        assert.equal(branchId, branch);
        assert.equal(category, 'Equipment');
        return [inventoryId];
    });
    const unit = { name: 'Monitor', price: 95, price_currency: 'USD', condition: 'New', site: 'Office' };
    await decide(identity(staff), 'receive', { assets: [unit] }).expect(200);
    assert.deepEqual(writes[0].inventory_ids, [inventoryId]);
    assert.equal(writes[0].actual_cost, 95);
});

test('approved repair completion updates the linked asset and records the cost', async t => {
    const { itAssetService } = await import('../modules/it-management/assets/services/it-asset.service.ts');
    const { decide, writes, transaction } = workflowFixture(t, { kind: 'repair', status: 'in_repair', approvalStatus: 'approved' });
    const change = t.mock.method(itAssetService, 'changeRepairState', async () => {});
    await decide(identity(staff), 'complete_repair', { actual_cost: 50, condition: 'Good' }).expect(200);
    assert.equal(change.mock.callCount(), 1);
    const [tx, id, branchId, starting, , condition] = change.mock.calls[0].arguments;
    assert.equal(tx, transaction);
    assert.deepEqual([id, branchId, starting, condition], [inventoryId, branch, false, 'Good']);
    assert.equal(writes[0].actual_cost, 50);
});

test('branch settings and shared catalogs enforce distinct write scopes', async () => {
    const local = api(identity(admin));
    const models = { branch_id: branch, version: null, models: [] };
    await local.get('/assets/branch-models').query({ branchId: other }).expect(403);
    await local.put('/assets/branch-models').send({ ...models, branch_id: other }).expect(403);
    await api(identity(staff)).put('/assets/branch-models').send(models).expect(403);
    await local.get('/assets/tagging').query({ branchId: other }).expect(403);
    for (const [route, field] of [['brands', 'brands'], ['purposes', 'purposes'], ['status-types', 'statusTypes']]) {
        await local.put('/assets/' + route).send({ branch_id: branch, version: null, [field]: [] }).expect(403);
    }
});

test('general settings exclude asset keys and reject mixed writes before saving', async t => {
    const { systemSettingsService } = await import('../modules/system/settings/services/system-settings.service.ts');
    const db = globalThis.prisma;
    const keys = ['it_asset_categories', 'it_asset_tagging:' + branch, 'it_asset_branch_models:' + other];
    db.system_settings = { findMany: async () => [...keys, 'language'].map(key => ({ key })) };
    t.after(() => { delete db.system_settings; });
    assert.deepEqual(await systemSettingsService.list(null), [{ key: 'language' }]);
    for (const key of keys) {
        const entries = [{ key: 'language', value: 'en' }, { key, value: '{}' }];
        await assert.rejects(systemSettingsService.update({ entries }, 'Test', 'Admin'), { statusCode: 403 });
    }
});

function approvalSettingsFixture(t) {
    const db = globalThis.prisma;
    const accounts = [staff, { ...admin, branch_id: null }, { ...staff, branch_id: other },
        { ...staff, category: 'employee' }, { ...staff, category: 'chairperson' }, staff,
        { ...staff, branch_id: null }].map((role, i) => ({
        user_id: randomUUID(), email: 'user' + i + '@example.invalid', app_roles: role,
    }));
    const users = accounts.map(({ user_id, email }, i) => ({
        id: user_id, email, deleted_at: i === 5 ? new Date() : null, banned_until: null,
    }));
    const assignments = [...accounts, { ...accounts[2], app_roles: staff }];
    let settings = null;
    db.it_asset_approval_settings = {
        findUnique: async () => settings,
        create: async ({ data }) => { settings = data; },
    };
    db.users = {
        findMany: async () => users,
        findUnique: async ({ where }) => users.find(user => user.id === where.id),
    };
    db.user_role_assignments.findMany = async () => assignments;
    db.employees.findMany = async () => [{ id: randomUUID(), branch_id: branch, email: accounts[6].email }];
    db.$transaction = async callback => callback({
        ...db,
        branches: { findFirst: async () => ({ id: branch }) },
        user_role_assignments: { findFirst: async ({ where }) => assignments.find(a => a.user_id === where.user_id) },
    });
    t.after(() => {
        delete db.it_asset_approval_settings;
        delete db.users;
        delete db.user_role_assignments.findMany;
        delete db.employees.findMany;
        delete db.$transaction;
    });
    return users.map(user => user.id);
}

test('approver directory uses current branch, employee fallback and active roles', async t => {
    const [local, globalAdmin, , , , , linked] = approvalSettingsFixture(t);
    const path = '/assets/approval-settings';
    await api(identity(admin)).get(path).query({ branchId: other }).expect(403);
    const operator = await api(identity(staff)).get(path).query({ branchId: branch }).expect(200);
    assert.deepEqual(operator.body.data.candidates, []);
    assert.equal(operator.body.data.canConfigure, false);
    const result = await api(identity(admin)).get(path).query({ branchId: branch }).expect(200);
    assert.deepEqual(result.body.data.candidates.map(item => item.id), [local, globalAdmin, linked]);
});

test('approval settings reject unauthorized, duplicate, out-of-scope and stale updates', async t => {
    const [local, globalAdmin, moved, employee, chair, deleted] = approvalSettingsFixture(t);
    const input = { branch_id: branch, expected_revision: null, bu_user_id: local, finance_user_id: globalAdmin };
    const path = '/assets/approval-settings';
    const user = identity(admin);
    const client = api(user);
    await api(identity(staff)).put(path).send(input).expect(403);
    await client.put(path).send({ ...input, branch_id: other }).expect(403);
    for (const userId of [moved, employee, chair]) {
        await client.put(path).send({ ...input, finance_user_id: userId }).expect(403);
    }
    for (const userId of [local, deleted]) {
        await client.put(path).send({ ...input, finance_user_id: userId }).expect(400);
    }
    const result = await client.put(path).send(input).expect(200);
    assert.equal(result.body.data.settings.updated_by, user.id);
    await client.put(path).send(input).expect(409);
});

test('legacy approval rechecks a reviewer who has moved to a different branch', async t => {
    const { transaction, reviewer, decide, writes } = workflowFixture(t, { legacy: true, status: 'pending_bu' });
    const moved = { ...staff, branch_id: other };
    roles.set(reviewer.id, moved);
    transaction.user_role_assignments.findFirst = async () => ({ app_roles: moved });
    const result = await api(reviewer).get('/assets/requests').expect(200);
    assert.deepEqual(result.body.data, []);
    await decide(reviewer, 'approve').expect(403);
    assert.deepEqual(writes, []);
});

test('changing approval mode only updates untouched legacy requests in the selected branch', async () => {
    const { syncPendingAssetApprovalRules } = await import('../modules/it-management/assets/services/asset-approval-settings.ts');
    const employee = randomUUID();
    const records = [{}, { branch_id: other }, { approval_instance_id: randomUUID() },
        { history: [{ action: 'bu_approve' }] }].map(changes => {
        const row = { id: randomUUID(), branch_id: branch, employee_id: employee, kind: 'purchase',
            status: 'pending_bu', created_by: randomUUID(), bu_user_id: randomUUID(), finance_user_id: randomUUID(),
            history: [], ...changes };
        return { id: row.id, employee_id: employee, branch_id: branch, value: JSON.stringify(row) };
    });
    const updates = [];
    const notices = [];
    const tx = {
        it_asset_requests: {
            findMany: async () => records,
            updateMany: async ({ where, data }) => {
                assert.equal(where.branch_id, branch);
                updates.push(JSON.parse(data.value));
                return { count: 1 };
            },
        },
        notifications: { create: async ({ data }) => notices.push(data.entity_id) },
    };
    await syncPendingAssetApprovalRules(tx, branch, 'OR', { id: randomUUID(), name: 'Admin' });
    assert.deepEqual(updates.map(row => row.id), [records[0].id]);
    assert.equal(updates[0].approval_mode, 'OR');
    assert.deepEqual(notices, Array(3).fill(records[0].id));
});

test('all asset, assignment, transfer and return routes require authentication', async () => {
    const client = api();
    for (const [prefix, router] of [
        ['/assets', itAssetRoutes], ['/assignments', assetAssignmentRoutes],
        ['/transfers', assetTransferRoutes], ['/returns', assetReturnRoutes],
    ]) {
        const routes = router.stack.filter(layer => layer.route).map(layer => layer.route);
        assert.ok(routes.length, prefix);
        for (const route of routes) {
            const path = prefix + route.path.replace(':id', inventoryId);
            for (const method of Object.keys(route.methods)) {
                const result = await client[method](path);
                assert.equal(result.status, 401, method + ' ' + path);
            }
        }
    }
});

for (const kind of ['purchase', 'repair']) {
    test(kind + ' read-only roles cannot decide through either approval route', async t => {
        const { approval, reviewer, decide, writes } = workflowFixture(t, { kind });
        const path = '/approval/reviews/' + approval.id;
        const body = { action: 'approve', version: approval.version, remark: 'Reviewed' };
        for (const role of [{ ...staff, category: 'employee' }, { ...staff, category: 'chairperson' }, null]) {
            roles.set(reviewer.id, role);
            const client = api(reviewer);
            const review = await client.get(path).expect(200);
            assert.equal(review.body.data.canDecide, false);
            if (role?.category !== 'employee') {
                const list = await client.get('/assets/requests').expect(200);
                assert.deepEqual(list.body.data[0].actions, []);
            }
            await client.post(path + '/decisions').send(body).expect(403);
            await decide(reviewer, 'approve').expect(403);
        }
        assert.equal(writes.length, 0);
    });

    test(kind + ' assigned Finance reviewer can decide without inventory management rights', async t => {
        const { approval, reviewer, cc, writes } = workflowFixture(t, { kind });
        roles.set(reviewer.id, { ...staff, name: 'Finance', allowed_modules: [] });
        const path = '/approval/reviews/' + approval.id;
        const body = { action: 'approve', version: approval.version, remark: 'Reviewed' };
        const client = api(reviewer);
        await client.get('/assets/statuses').expect(403);
        await api(cc).post(path + '/decisions').send(body).expect(403);
        const review = await client.get(path).expect(200);
        assert.equal(review.body.data.canDecide, true);
        await client.post(path + '/decisions').send(body).expect(200);
        assert.deepEqual(writes.map(row => row.status), ['approved']);
    });

    test(kind + ' preview requires filing rights even for the signed-in employee', async t => {
        const user = identity(staff);
        t.mock.method(globalThis.prisma.employees, 'findFirst', async () => ({ id: user.employeeId, branch_id: branch }));
        for (const role of [{ ...staff, category: 'employee' }, { ...staff, category: 'chairperson' },
            { ...staff, allowed_modules: [] }, { ...staff, branch_id: other }]) {
            roles.set(user.id, role);
            await api(user).get('/approval/preview').query({ module: 'asset_' + kind, employeeId: user.employeeId }).expect(403);
        }
    });
}

test('request access viewers see every request of their granted kind, read-only', async t => {
    const { transaction } = workflowFixture(t);
    const viewer = identity({ ...staff, name: 'Employee', category: 'employee', allowed_modules: [] });
    const grants = new Map();
    transaction.system_settings.findMany = async ({ where }) => where.key.in.map(key => ({ key, value: grants.get(key) ?? null }));
    transaction.approval_instances.findMany = async () => [];
    await api(viewer).get('/assets/requests').expect(403);
    grants.set('asset_repair_record_viewer_ids', JSON.stringify([viewer.employeeId]));
    assert.deepEqual((await api(viewer).get('/assets/requests?scope=approvals').expect(200)).body.data, []);
    grants.set('asset_purchase_record_viewer_ids', JSON.stringify([viewer.employeeId]));
    const [row] = (await api(viewer).get('/assets/requests').expect(200)).body.data;
    assert.equal(row.kind, 'purchase');
    assert.deepEqual(row.actions, []);
    assert.equal(row.can_view_approval, true);
    await api(viewer).get('/assets/requests?scope=management&branchId=' + branch).expect(403);
});
