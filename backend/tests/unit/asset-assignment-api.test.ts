import { getAuthorizedAssignments } from '../../modules/it-management/assets/services/asset-assignment-queries.js';
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { Request, Response } from 'express';
import { prisma } from '../../config/database.js';
import { changeAssetRecord } from '../../modules/it-management/assets/controllers/it-asset-record.controller.js';
import { listAssetAssignments, returnAssetAssignment } from '../../modules/it-management/assets/controllers/asset-assignments.controller.js';
import { assetHandoversController } from '../../modules/it-management/assets/controllers/asset-handovers.controller.js';
import { assetTransfersController } from '../../modules/it-management/assets/controllers/asset-transfers.controller.js';
import { assetTransferService } from '../../modules/it-management/assets/services/asset-transfer.service.js';
import { itAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import { updateAssetRecord } from '../../modules/it-management/assets/services/asset-record-mutations.js';
import { requireAssetManagement } from '../../modules/it-management/assets/services/it-asset-access.js';
import { assignmentStore } from './support/asset-assignment-store.js';

const cycleId = '10000000-0000-4000-8000-000000000001';
const assignId = '10000000-0000-4000-8000-000000000002';
const returnId = '10000000-0000-4000-8000-000000000003';
const editId = '10000000-0000-4000-8000-000000000004';

function fixture(t: TestContext) {
    const original = { role: prisma.user_role_assignments.findFirst, transaction: prisma.$transaction };
    t.after(() => { prisma.user_role_assignments.findFirst = original.role; prisma.$transaction = original.transaction; });
    const changes: any[] = [];
    const store = assignmentStore();
    store.rows.push({ id: cycleId, asset_id: 'asset', employee_id: 'employee', assignment_event_id: assignId,
        return_event_id: returnId, assigned_at: new Date('2026-12-01'), returned_at: new Date('2026-12-10'),
        assign_note: 'Working', return_note: 'Received', assignment_deleted: false, return_deleted: false });
    const sources = ['Assigned', 'Returned'].map((action, index) => ({ id: index ? returnId : assignId, action,
        entity_id: 'asset', branch_id: 'branch', created_at: new Date('2026-12-01'), metadata: {
            assignment_id: cycleId, employee_id: 'employee', effective_date: index ? '2026-12-10' : '2026-12-01',
            assign_note: 'Working', return_note: 'Received', remark: 'Original remark', to_date_never: false, to_date: '2026-12-20',
        } })) as any;
    const tx = { it_asset_assignments: store, audit_logs: {
        findFirst: async ({ where }: any) => sources.find(row => row.id === where.id) ?? null,
        findMany: async ({ where }: any) => changes.filter(row => row.entity_id === where.entity_id),
        create: async ({ data }: any) => { const row = { id: editId, ...data }; changes.push(row); return row; },
    } };
    prisma.user_role_assignments.findFirst = (async () => ({ app_roles: {
        name: 'Super Admin', category: 'super_admin', branch_id: null, is_admin: true, allowed_modules: ['*'],
    } })) as any;
    prisma.$transaction = (async (fn: any) => fn(tx)) as any;
    const invoke = async (body: object, part = 'assignment', id = cycleId, method = 'PATCH') => {
        let error: any;
        let result: any;
        await changeAssetRecord({ params: { id }, query: { part }, body, method,
            user: { id: 'user' } } as unknown as Request,
            { json: (value: any) => { result = value; } } as Response, value => { error = value; });
        return { error, result };
    };
    return { changes, store, invoke, sources, tx };
}

test('PATCH uses cycle IDs, preserves omitted fields and changes a due date independently', async t => {
    const f = fixture(t);
    const response = await f.invoke({ expected_revision: assignId, to_date: '2026-12-25' });
    assert.equal(response.error, undefined);
    assert.equal(f.changes[0].entity_id, assignId);
    assert.equal(f.changes[0].metadata.to_date, '2026-12-25');
    assert.equal(f.changes[0].metadata.remark, 'Original remark');
    assert.equal(f.store.rows[0].assign_note, 'Working');
});

test('return part updates only the return condition and supports explicit clears', async t => {
    const f = fixture(t);
    const response = await f.invoke({ expected_revision: returnId, return_note: '' }, 'return');
    assert.equal(response.error, undefined);
    assert.equal(f.changes[0].entity_id, returnId);
    assert.equal(f.store.rows[0].return_note, '');
    assert.equal(f.store.rows[0].assign_note, 'Working');
});

test('stale revisions, audit IDs and invalid partial dates cannot write records', async t => {
    const f = fixture(t);
    assert.ok((await f.invoke({ expected_revision: returnId, remark: 'Wrong revision' })).error);
    assert.ok((await f.invoke({ expected_revision: assignId, remark: 'Wrong ID' }, 'assignment', assignId)).error);
    assert.ok((await f.invoke({ expected_revision: assignId, to_date: '2026-11-01' })).error);
    assert.ok((await f.invoke({ expected_revision: assignId, to_date: null })).error);
    assert.equal(f.changes.length, 0);
});

test('Never clears an existing due date, and deleting a return preserves the assignment', async t => {
    const f = fixture(t);
    assert.equal((await f.invoke({ expected_revision: assignId, to_date_never: true })).error, undefined);
    assert.equal(f.changes[0].metadata.to_date, null);
    assert.equal((await f.invoke({ expected_revision: returnId }, 'return', cycleId, 'DELETE')).error, undefined);
    assert.equal(f.store.rows[0].return_deleted, true);
    assert.equal(f.store.rows[0].assignment_deleted, false);
});

test('employee roles cannot read management assignments or mutate handovers', async t => {
    const f = fixture(t);
    prisma.user_role_assignments.findFirst = (async () => ({ app_roles: {
        name: 'Employee', category: 'employee', branch_id: 'branch', is_admin: false, allowed_modules: ['it-management'],
    } })) as any;
    assert.ok((await f.invoke({ expected_revision: assignId, remark: 'Denied' })).error);
    let error: any;
    await listAssetAssignments({ params: {}, query: {}, user: { id: 'user' } } as unknown as Request,
        {} as Response, value => { error = value; });
    assert.ok(error);
    assert.equal(f.changes.length, 0);
});


test('single return derives custody from the cycle and sends its identity to the atomic batch', async t => {
    fixture(t);
    const original = { cycle: prisma.it_asset_assignments.findUnique, scope: itAssetService.getScope, batch: assetHandoversController.returnAssets };
    t.after(() => { prisma.it_asset_assignments.findUnique = original.cycle; itAssetService.getScope = original.scope; assetHandoversController.returnAssets = original.batch; });
    let closed = false;
    prisma.it_asset_assignments.findUnique = (async () => ({ id: cycleId, asset_id: 'asset', employee_id: 'employee',
        assignment_deleted: false, returned_at: closed ? new Date() : null })) as any;
    itAssetService.getScope = (async () => ({ branchId: 'branch' })) as any;
    let saved: any;
    assetHandoversController.returnAssets = (async (_req, _res, _next, body) => { saved = { body }; }) as any;
    const req = { params: { id: cycleId }, user: { id: 'user' }, body: {
        date: '2026-12-10', remark: 'Received', return_note: 'Working', attachments: [],
    } } as unknown as Request;
    let error: any;
    await returnAssetAssignment(req, {} as Response, value => { error = value; });
    assert.equal(error, undefined);
    assert.equal(saved.body.employee_id, 'employee');
    assert.deepEqual(saved.body.assets, [{ asset_id: 'asset', expected_assignment_id: cycleId, return_note: 'Working' }]);
    saved = null;
    closed = true;
    await returnAssetAssignment(req, {} as Response, value => { error = value; });
    assert.ok(error);
    assert.equal(saved, null);
});


test('transfer creation reads asset_id from the resource body', async t => {
    fixture(t);
    const original = { scope: itAssetService.getScope, change: assetTransferService.create };
    t.after(() => { itAssetService.getScope = original.scope; assetTransferService.create = original.change; });
    itAssetService.getScope = (async () => ({ branchId: cycleId })) as any;
    let saved: any;
    assetTransferService.create = (async (id, input) => { saved = { id, input }; return {}; }) as any;
    let error: any;
    const req = { params: {}, body: { asset_id: cycleId, type_id: 'transfer', branch_id: returnId,
        site: 'New office', effective_date: '2026-12-10', expected_branch_id: cycleId },
        user: { id: 'user' } } as unknown as Request;
    await assetTransfersController.createAssetTransfer(req, { json: () => {} } as unknown as Response, value => { error = value; });
    assert.equal(error, undefined);
    assert.equal(saved.id, cycleId);
    assert.equal(saved.input.branch_id, returnId);
    assert.equal(saved.input.asset_id, undefined);
});

test('assignment handler checks the recipient and every asset before saving a batch', async t => {
    fixture(t);
    let saves = 0;
    let blockedAsset = true;
    t.mock.method(itAssetService, 'getEmployeeScope', async () => ({ branch_id: cycleId }) as any);
    t.mock.method(itAssetService, 'getScope', async (id: string) => {
        if (blockedAsset && id === returnId) throw new Error('Asset unavailable');
        return { branchId: cycleId } as any;
    });
    const save = t.mock.method(itAssetService, 'assignBatch', async () => { saves++; return []; });
    const assignments = [assignId, returnId].map(asset_id => ({ asset_id, date: '2026-12-01',
        remark: 'Issued', assign_note: 'Charger checked', assign_for: 'Full Day', to_date_never: true, to_date: null,
        attachments: [{ name: 'handover.pdf', url: 'https://example.com/handover.pdf' }],
    }));
    const req = { body: { employee_id: cycleId, assignments }, user: { id: 'user', email: 'manager@example.com' } } as unknown as Request;
    let error: any;
    await assetHandoversController.assignAssets(req, { json: () => {} } as unknown as Response, value => { error = value; });
    assert.match(error.message, /unavailable/);
    assert.equal(saves, 0);
    blockedAsset = false;
    error = undefined;
    await assetHandoversController.assignAssets(req, { json: () => {} } as unknown as Response, value => { error = value; });
    assert.equal(error, undefined);
    assert.equal(saves, 1);
    const [employeeId, saved, actor, branches] = save.mock.calls[0].arguments as any[];
    assert.equal(employeeId, cycleId);
    assert.deepEqual(saved, assignments);
    assert.equal(actor, 'manager@example.com');
    assert.deepEqual([...branches], [[assignId, cycleId], [returnId, cycleId]]);
});

test('return handler preserves cycle IDs, conditions and attachments in its batch call', async t => {
    fixture(t);
    t.mock.method(itAssetService, 'getScope', async () => ({ branchId: cycleId }) as any);
    const save = t.mock.method(itAssetService, 'returnBatch', async () => []);
    const body = { employee_id: cycleId, date: '2026-12-10', remark: 'Received',
        attachments: [{ name: 'return.pdf', url: 'https://example.com/return.pdf' }],
        assets: [{ asset_id: assignId, expected_assignment_id: returnId, return_note: '' }],
    };
    let error: any;
    await assetHandoversController.returnAssets({ body, user: { id: 'user' } } as unknown as Request,
        { json: () => {} } as unknown as Response, value => { error = value; });
    assert.equal(error, undefined);
    const [employeeId, assets, details, actor] = save.mock.calls[0].arguments as any[];
    assert.equal(employeeId, cycleId);
    assert.deepEqual(assets, body.assets);
    assert.deepEqual(details, { date: body.date, remark: body.remark, attachments: body.attachments });
    assert.equal(actor, 'user');
});


test('record schemas distinguish PATCH fields from ordinary and forced deletion', async t => {
    const f = fixture(t);
    assert.ok((await f.invoke({ expected_revision: assignId })).error);
    assert.ok((await f.invoke({ expected_revision: assignId, force: true })).error);
    assert.ok((await f.invoke({ expected_revision: returnId, remark: 'Not a delete field' }, 'return', cycleId, 'DELETE')).error);
    assert.equal(f.changes.length, 0);
    const deleted = await f.invoke({ expected_revision: returnId, force: false }, 'return', cycleId, 'DELETE');
    assert.equal(deleted.error, undefined);
    assert.equal(f.changes[0].action, 'Record Deleted');
    assert.equal(f.changes[0].metadata.effective_date, undefined);
});

test('historical returns retain the audit assigned-date fallback', async t => {
    const f = fixture(t);
    // Legacy event reads may have no linked cycle summary; use the audit date.
    f.store.findFirst = async () => null;
    f.sources[1].metadata.assigned_at = '2026-12-01T00:00:00Z';
    const response = await f.invoke({ expected_revision: returnId, date: '2026-11-30' }, 'return');
    assert.match(response.error.message, /before the assignment date/);
    assert.equal(f.changes.length, 0);
});

test('normal deletion cannot hide an active assignment', async t => {
    const f = fixture(t);
    f.store.rows[0].returned_at = null;
    const response = await f.invoke({ expected_revision: assignId }, 'assignment', cycleId, 'DELETE');
    assert.match(response.error.message, /Return the asset before deleting/);
    assert.equal(f.changes.length, 0);
});

test('service merges updates without mutating caller input', async t => {
    const f = fixture(t);
    const access = await requireAssetManagement({ user: { id: 'user' } } as unknown as Request);
    const input = Object.freeze({ expected_revision: assignId, to_date_never: true });
    await updateAssetRecord({ assignmentId: cycleId, part: 'assignment', actor: 'user', access }, input);
    assert.deepEqual(input, { expected_revision: assignId, to_date_never: true });
    assert.equal(f.changes[0].metadata.to_date, null);
    assert.equal(f.changes[0].metadata.remark, 'Original remark');
});

test('forced deletion still requires current asset access and delegates within the transaction', async t => {
    const f = fixture(t);
    const asset = { branch_id: 'branch', employees: null };
    (f.tx as any).it_assets = { findFirst: async () => asset };
    const forceDelete = t.mock.method(itAssetService, 'forceDeleteAssignmentInTransaction', async () => ({ deleted: true }) as any);
    const response = await f.invoke({ expected_revision: assignId, force: true }, 'assignment', cycleId, 'DELETE');
    assert.equal(response.error, undefined);
    assert.deepEqual(response.result.data, { deleted: true });
    assert.equal(forceDelete.mock.calls[0].arguments[0], f.tx);
    assert.equal(forceDelete.mock.calls[0].arguments[1].id, assignId);
    assert.equal(forceDelete.mock.calls[0].arguments[2], assignId);
    assert.equal(f.changes.length, 0);
});

test('replacement retains unchanged handover fields and preserves explicit clears', async t => {
    const f = fixture(t);
    const access = await requireAssetManagement({ user: { id: 'user' } } as unknown as Request);
    t.mock.method(itAssetService, 'getScope', async () => ({ branchId: 'branch' }) as any);
    t.mock.method(itAssetService, 'getEmployeeScope', async () => ({ branch_id: 'branch' }) as any);
    const replace = t.mock.method(itAssetService, 'reviseRecordInTransaction', async () => ({}) as any);
    const employeeId = '10000000-0000-4000-8000-000000000010';
    const result = await updateAssetRecord({ assignmentId: cycleId, part: 'assignment', actor: 'user', access }, {
        expected_revision: assignId, employee_id: employeeId, assign_note: '', attachments: [],
    });
    assert.deepEqual(result, { replaced: true });
    const values = replace.mock.calls[0].arguments[3];
    assert.equal(values.employee_id, employeeId);
    assert.equal(values.date, '2026-12-01');
    assert.equal(values.remark, 'Original remark');
    assert.equal(values.assign_note, '');
    assert.deepEqual(values.attachments, []);
    assert.equal(f.changes.length, 0);
});

/**
 * Unauthorized readers must be rejected before malformed record IDs are parsed.
 */
test('management read permission checks precede assignment ID validation', async t => {
    fixture(t);
    prisma.user_role_assignments.findFirst = (async () => ({ app_roles: {
        name: 'Employee', category: 'employee', branch_id: 'branch', is_admin: false, allowed_modules: ['it-management'],
    } })) as any;
    let error: any;
    await listAssetAssignments({ params: { id: 'invalid' }, query: {}, user: { id: 'user' } } as unknown as Request,
        {} as Response, value => { error = value; });
    assert.equal(error?.statusCode, 403);
});


/**
 * Management reads must not expose the other business unit's side of a handover.
 */
test('assignment queries preserve filters and independently hide inaccessible events', async t => {
    const f = fixture(t);
    const original = { list: prisma.it_asset_assignments.findMany, first: prisma.it_asset_assignments.findFirst,
        changes: prisma.audit_logs.findMany };
    t.after(() => { prisma.it_asset_assignments.findMany = original.list;
        prisma.it_asset_assignments.findFirst = original.first; prisma.audit_logs.findMany = original.changes; });
    const cycle = { ...f.store.rows[0], assignment_event: { ...f.sources[0], branch_id: 'other' },
        return_event: f.sources[1], asset: { employee_id: null, employees: null } };
    let where: any;
    prisma.it_asset_assignments.findMany = (async (args: any) => { where = args.where; return [cycle]; }) as any;
    prisma.it_asset_assignments.findFirst = f.store.findFirst as any;
    prisma.audit_logs.findMany = (async () => []) as any;
    const access = await requireAssetManagement({ user: { id: 'user' } } as unknown as Request);
    const rows: any = await getAuthorizedAssignments({ ...access, global: false, branchId: 'branch' },
        { status: 'returned', employee_id: 'employee' });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].assignment, null);
    assert.equal(rows[0].return.metadata.return_note, 'Received');
    assert.equal(where.employee_id, 'employee');
    assert.deepEqual(where.returned_at, { not: null });
    assert.equal(where.return_deleted, false);
    assert.deepEqual(where.OR, [{ assignment_event: { branch_id: 'branch' } }, { return_event: { branch_id: 'branch' } }]);
});
