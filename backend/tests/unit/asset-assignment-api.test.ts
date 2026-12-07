import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { Request, Response } from 'express';
import { prisma } from '../../config/database.js';
import { changeAssetRecord } from '../../modules/it-management/assets/controllers/it-asset-record.controller.js';
import { listAssetAssignments, returnAssetAssignment } from '../../modules/it-management/assets/controllers/asset-assignments.controller.js';
import { itAssetController } from '../../modules/it-management/assets/controllers/it-asset.controller.js';
import { itAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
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
    return { changes, store, invoke };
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
    const original = { cycle: prisma.it_asset_assignments.findUnique, scope: itAssetService.getScope, batch: itAssetController.batch };
    t.after(() => { prisma.it_asset_assignments.findUnique = original.cycle; itAssetService.getScope = original.scope; itAssetController.batch = original.batch; });
    let closed = false;
    prisma.it_asset_assignments.findUnique = (async () => ({ id: cycleId, asset_id: 'asset', employee_id: 'employee',
        assignment_deleted: false, returned_at: closed ? new Date() : null })) as any;
    itAssetService.getScope = (async () => ({ branchId: 'branch' })) as any;
    let saved: any;
    itAssetController.batch = (async (_req, _res, _next, returning, body) => { saved = { returning, body }; }) as any;
    const req = { params: { id: cycleId }, user: { id: 'user' }, body: {
        date: '2026-12-10', remark: 'Received', return_note: 'Working', attachments: [],
    } } as unknown as Request;
    let error: any;
    await returnAssetAssignment(req, {} as Response, value => { error = value; });
    assert.equal(error, undefined);
    assert.equal(saved.returning, true);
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
    const original = { scope: itAssetService.getScope, change: itAssetService.changeStatus };
    t.after(() => { itAssetService.getScope = original.scope; itAssetService.changeStatus = original.change; });
    itAssetService.getScope = (async () => ({ branchId: cycleId })) as any;
    let saved: any;
    itAssetService.changeStatus = (async (id, input) => { saved = { id, input }; return {}; }) as any;
    let error: any;
    const req = { params: {}, body: { asset_id: cycleId, type_id: 'transfer', branch_id: returnId,
        site: 'New office', effective_date: '2026-12-10', expected_branch_id: cycleId },
        user: { id: 'user' } } as unknown as Request;
    await itAssetController.changeStatus(req, { json: () => {} } as unknown as Response, value => { error = value; });
    assert.equal(error, undefined);
    assert.equal(saved.id, cycleId);
    assert.equal(saved.input.branch_id, returnId);
    assert.equal(saved.input.asset_id, undefined);
});
