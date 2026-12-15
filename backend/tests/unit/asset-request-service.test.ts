import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { prisma } from '../../config/database.js';
import {
    applyAssetRequestDecision,
    createAssetRequest,
} from '../../modules/it-management/assets/services/asset-request.service.js';
import { itAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import {
    AssetRequestAction as Action,
    AssetRequestStatus as Status,
} from '../../modules/it-management/assets/constants/asset-request.enums.js';
import { UNRESTRICTED_ORG_SCOPE } from '../../modules/it-management/assets/services/asset-org-scope.js';

/**
 * Supplies an isolated request transaction so tests cannot write to the database.
 */
function fixture(t: TestContext, status = Status.PendingBU, kind: 'repair' | 'purchase' = 'repair') {
    const row: any = {
        id: 'request',
        revision: 'revision',
        kind,
        status,
        branch_id: 'branch',
        employee_id: null,
        created_by: 'requester',
        bu_user_id: 'bu',
        finance_user_id: 'finance',
        category_id: 'laptop',
        category_name: 'Laptop',
        approval_mode: 'AND',
        history: [],
        quantity: 1,
        estimated_cost: 100,
        currency: 'USD',
        asset_id: 'asset',
        created_at: '2026-12-08',
    };
    const writes: any[] = [];
    const notifications: any[] = [];
    const category = { id: 'laptop', name: 'Laptop', status: 'Active', allowRequest: true };
    const tx: any = {
        approval_flow_assignments: { findMany: async () => [] },
        it_asset_requests: {
            findUnique: async () => ({ id: row.id, value: JSON.stringify(row) }),
            findMany: async () => [],
            updateMany: async ({ data, where }: any) => {
                writes.push({ data, where });
                return { count: 1 };
            },
            create: async ({ data }: any) => {
                writes.push(data);
                return data;
            },
        },
        notifications: {
            create: async ({ data }: any) => {
                notifications.push(data);
            },
        },
        users: {
            findUnique: async ({ where }: any) => ({
                id: where.id,
                email: `${where.id}@example.com`,
                deleted_at: null,
                banned_until: null,
            }),
        },
        user_role_assignments: {
            findFirst: async () => ({
                display_name: 'Approver',
                app_roles: { category: 'admin', name: 'Admin', is_admin: true },
            }),
        },
        system_settings: {
            findUnique: async () => ({
                key: 'it_asset_categories',
                value: JSON.stringify({ categories: [category] }),
            }),
        },
        employees: { findFirst: async () => null },
        branches: { findFirst: async () => ({ id: 'branch', status: 'active' }) },
        it_asset_approval_settings: {
            findUnique: async () => ({ bu_user_id: 'bu', finance_user_id: 'finance', approval_mode: 'AND' }),
        },
        it_assets: {
            findFirst: async () => ({
                id: 'asset',
                name: 'Laptop',
                branch_id: 'branch',
                status: 'inventory',
                category: 'Laptop',
                type: null,
            }),
        },
    };
    const original = prisma.$transaction;
    t.after(() => {
        prisma.$transaction = original;
    });
    let options: any;
    prisma.$transaction = (async (callback: any, transactionOptions: any) => {
        options = transactionOptions;
        return callback(tx);
    }) as any;
    const access: any = {
        global: true,
        hasModule: true,
        employeeOnly: false,
        isChairperson: false,
        scopedByOrg: false,
        orgScope: UNRESTRICTED_ORG_SCOPE(),
    };
    const decide = (action: Action, input: any = {}, user = 'manager') =>
        applyAssetRequestDecision(
            row.id,
            { expected_revision: row.revision, action, remark: 'Checked', ...input },
            access,
            { id: user }
        );
    return {
        row,
        tx,
        writes,
        notifications,
        access,
        decide,
        get options() {
            return options;
        },
    };
}

test('BU approval advances AND workflow and notifies Finance within the transaction', async (t) => {
    const f = fixture(t);
    const result = await f.decide(Action.Approve, {}, 'bu');
    assert.equal(result.status, Status.PendingFinance);
    assert.equal(result.history[0].action, 'bu_approve');
    assert.ok(f.notifications.some((item) => item.recipient_user_id === 'finance'));
    assert.equal(f.writes.length, 1);
    assert.equal(f.options.isolationLevel, 'Serializable');
    assert.equal(f.options.timeout, 30000);
});

test('stale, self-approved and out-of-stage decisions cannot write requests', async (t) => {
    const f = fixture(t);
    await assert.rejects(f.decide(Action.Approve, { expected_revision: 'stale' }, 'bu'), /changed/);
    await assert.rejects(f.decide(Action.Receive), /not permitted/);
    f.row.created_by = 'bu';
    await assert.rejects(f.decide(Action.Approve, {}, 'bu'), /not permitted|Self-approval/);
    assert.equal(f.writes.length, 0);
    assert.equal(f.notifications.length, 0);
});

test('OR approval completes approval and notifies the other approver', async (t) => {
    const f = fixture(t, Status.PendingEither);
    f.row.approval_mode = 'OR';
    const result = await f.decide(Action.Approve, {}, 'finance');
    assert.equal(result.status, Status.Approved);
    assert.ok(f.notifications.some((item) => item.recipient_user_id === 'bu'));
});

test('repair completion validates cost and condition before changing inventory', async (t) => {
    const f = fixture(t, Status.InRepair);
    const repair = t.mock.method(itAssetService, 'changeRepairState', async () => ({} as any));
    await assert.rejects(f.decide(Action.CompleteRepair, { actual_cost: 101, condition: 'Good' }), /budget/);
    await assert.rejects(f.decide(Action.CompleteRepair, { actual_cost: 90 }), /condition/);
    assert.equal(repair.mock.calls.length, 0);
    const result = await f.decide(Action.CompleteRepair, { actual_cost: 90, condition: 'Good' });
    assert.equal(result.status, Status.Completed);
    assert.equal(result.actual_cost, 90);
    assert.equal(repair.mock.calls[0].arguments[0], f.tx);
    assert.deepEqual(f.notifications.map((item) => item.recipient_user_id).sort(), [
        'bu',
        'finance',
        'requester',
    ]);
});

test('receiving validates quantity, budget and currency before creating approved inventory', async (t) => {
    const f = fixture(t, Status.Purchased, 'purchase');
    const receive = t.mock.method(itAssetService, 'receiveApprovedPurchase', async () => ['new-asset']);
    await assert.rejects(f.decide(Action.Receive, { assets: [] }), /all 1 units/);
    await assert.rejects(
        f.decide(Action.Receive, { assets: [{ price: 101, price_currency: 'USD' }] }),
        /budget/
    );
    await assert.rejects(
        f.decide(Action.Receive, { assets: [{ price: 90, price_currency: 'KHR' }] }),
        /currency/
    );
    assert.equal(receive.mock.calls.length, 0);
    const result = await f.decide(Action.Receive, { assets: [{ price: 90, price_currency: 'USD' }] });
    assert.equal(result.status, Status.Received);
    assert.deepEqual(result.inventory_ids, ['new-asset']);
    assert.equal(receive.mock.calls[0].arguments[0], f.tx);
});

test('repair submission snapshots inventory and rejects another open request', async (t) => {
    const f = fixture(t);
    const input: any = {
        kind: 'repair',
        branch_id: 'branch',
        asset_id: 'asset',
        quantity: 1,
        reason: 'Will not boot',
        estimated_cost: 100,
        currency: 'USD',
        required_date: null,
        attachments: [],
    };
    const result = await createAssetRequest(input, f.access, { id: 'requester' });
    assert.equal(result.asset_name, 'Laptop');
    assert.equal(result.status, Status.PendingBU);
    assert.equal(result.category_id, 'laptop');
    assert.equal(f.writes.length, 1);
    f.tx.it_asset_requests.findMany = async () => [{ value: JSON.stringify(f.row) }];
    await assert.rejects(createAssetRequest(input, f.access, { id: 'requester' }), /open repair request/);
    assert.equal(f.writes.length, 1);
});

for (const kind of ['purchase', 'repair'] as const) {
    test(`matched asset ${kind} uses its existing decision endpoint with Global Approval`, async t => {
        const f = fixture(t);
        const reviewer = { id: '11111111-1111-4111-8111-111111111112', email: 'reviewer@example.com', display_name: 'Reviewer' };
        const userId = 'reviewer';
        f.tx.approval_flow_assignments.findMany = async ({ where }: any) => {
            assert.equal(where.module, `asset_${kind}`);
            return [{ flow_id: 'flow', flow: { name: 'Asset flow', steps: [
                { mode: 'AND', reviewers: [{ type: 'employee', target: reviewer.id }] },
            ] } }];
        };
        f.tx.it_asset_approval_settings.findUnique = async () => { throw new Error('Legacy settings should not be loaded'); };
        f.tx.employees.findFirst = async () => reviewer;
        f.tx.employees.findMany = async () => [reviewer];
        f.tx.user_role_assignments.findMany = async () => [{ user_id: userId, email: reviewer.email }];
        f.tx.notifications.createMany = async ({ data }: any) => f.notifications.push(...data);
        let instance: any;
        f.tx.approval_instances = {
            create: async ({ data }: any) => instance = { ...data, id: 'instance', version: 0, status: 'pending', decisions: [] },
            findUnique: async () => instance,
            updateMany: async ({ data }: any) => {
                instance = { ...instance, ...data, version: instance.version + 1 };
                return { count: 1 };
            },
        };
        const input = {
            kind, branch_id: 'branch', category_id: 'laptop', quantity: 1, reason: 'Office laptop',
            estimated_cost: 100, currency: 'USD', required_date: null, attachments: [],
            ...(kind === 'repair' ? { asset_id: 'asset' } : { asset_name: 'Laptop', specifications: '16GB RAM' }),
        };
        const request = await createAssetRequest(input, f.access, { id: 'requester' });
        assert.equal(request.approval_instance_id, instance.id);
        assert.equal(request.status, Status.PendingApproval);
        assert.deepEqual(request.actions, []);
        assert.deepEqual(f.notifications.map(item => item.recipient_user_id), [userId]);
        f.tx.it_asset_requests.findUnique = async () => ({ id: request.id, value: f.writes[0].value });
        const action = kind === 'purchase' ? Action.Approve : Action.Reject;
        const decision = { expected_revision: request.revision, action, remark: 'Checked' };
        await assert.rejects(applyAssetRequestDecision(request.id, decision, f.access, { id: 'requester' }), /cannot decide/);
        assert.equal(f.writes.length, 1);
        const reviewerAccess = { ...f.access, employeeOnly: true };
        const response = await applyAssetRequestDecision(request.id, decision, reviewerAccess, { id: userId, employeeId: reviewer.id });
        const updated = JSON.parse(f.writes[1].data.value);
        assert.equal(response.status, kind === 'purchase' ? Status.Approved : Status.Rejected);
        assert.equal(updated.status, response.status);
        assert.equal(updated.history.at(-1).action, action);
        assert.deepEqual(f.notifications.map(item => item.recipient_user_id), [userId, 'requester']);
    });
}

/**
 * Purchase submission preserves the organization default, approval mode and snapshot fields.
 */
test('purchase creation resolves one scoped department and notifies both OR approvers', async t => {
    const f = fixture(t);
    f.tx.it_asset_approval_settings.findUnique = async () => ({ bu_user_id: 'bu', finance_user_id: 'finance', approval_mode: 'OR' });
    const access = { ...f.access, scopedByOrg: true, orgScope: {
        ...UNRESTRICTED_ORG_SCOPE(), restricted: true, departments: new Set(['production']), departmentNames: ['Production'],
    } };
    const input: any = { kind: 'purchase', branch_id: 'branch', category_id: 'laptop', quantity: 1,
        asset_name: 'Office laptop', specifications: '16GB RAM', reason: 'New hire', vendor_supplier: 'Supplier',
        estimated_cost: 100, currency: 'USD', required_date: null, attachments: [],
    };
    const result = await createAssetRequest(input, access, { id: 'requester', email: 'requester@example.com' });
    assert.equal(result.requested_for, 'Production');
    assert.equal(result.status, Status.PendingEither);
    assert.equal(result.approval_mode, 'OR');
    assert.equal(result.asset_name, 'Office laptop');
    assert.equal(result.specifications, '16GB RAM');
    assert.equal(result.vendor_supplier, 'Supplier');
    assert.equal(result.created_by_name, 'requester@example.com');
    assert.deepEqual(f.notifications.map(item => item.recipient_user_id), ['bu', 'finance']);
});

/**
 * Organization and independent-approval rules must fail before persisting a submission.
 */
test('purchase submission rejects out-of-scope organizations and self-approvers', async t => {
    const f = fixture(t);
    const input: any = { kind: 'purchase', branch_id: 'branch', category_id: 'laptop', quantity: 1,
        asset_name: 'Laptop', specifications: '16GB', reason: 'Work', estimated_cost: 100,
        currency: 'USD', required_date: null, attachments: [], requested_for: 'Finance',
    };
    const access = { ...f.access, scopedByOrg: true, orgScope: {
        ...UNRESTRICTED_ORG_SCOPE(), restricted: true, departments: new Set(['production']), departmentNames: ['Production'],
    } };
    await assert.rejects(createAssetRequest(input, access, { id: 'requester' }), /within your department or division/);
    await assert.rejects(createAssetRequest(input, f.access, { id: 'bu' }), /independent BU and Finance/);
    assert.equal(f.writes.length, 0);
    assert.equal(f.notifications.length, 0);
});
