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
