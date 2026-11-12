import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import type { E2EContext } from './context.js';

export async function runScenarios03(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;


    await step('Profile', 'PATCH /api/v1/employees/:id rejects duplicate email and normalized phone without changing the target', async () => {
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const duplicateEmail = `e2e_duplicate_${suffix}@example.test`;
      const createdIds: string[] = [];
      try {
        const duplicate = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Duplicate', email: duplicateEmail, phone: '+855123456789', branch_id: adminAssignment?.app_roles?.branch_id ?? null },
          select: { id: true },
        });
        createdIds.push(duplicate.id);
        const target = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Target', email: `e2e_target_${suffix}@example.test`, phone: '+855987654321', branch_id: adminAssignment?.app_roles?.branch_id ?? null },
          select: { id: true, email: true, phone: true },
        });
        createdIds.push(target.id);

        const limitedAssignments = await prisma.user_role_assignments.findMany({
          where: { deleted_at: null, user_id: { not: null }, app_roles: { is_admin: false } },
          select: { user_id: true, email: true, app_roles: { select: { allowed_modules: true } } },
          take: 50,
        });
        const limitedAssignment = limitedAssignments.find((assignment) => !assignment.app_roles?.allowed_modules.includes('employees'));
        if (limitedAssignment?.user_id) {
          const limitedSession = await tokenService.createSession({ id: limitedAssignment.user_id, email: limitedAssignment.email }, 'E2E-Employee-Privacy', '127.0.0.1');
          try {
            const duplicateLookup = await fetch(`${baseUrl}/api/v1/employees/duplicate-check`, {
              method: 'POST',
              headers: { ...authHeaders, Authorization: `Bearer ${limitedSession.accessToken}` },
              body: JSON.stringify({ email: duplicateEmail }),
            });
            if (!duplicateLookup.ok) throw new Error(`Duplicate lookup returned HTTP ${duplicateLookup.status}`);
            const result = await duplicateLookup.json() as any;
            if (result.data?.email?.display_name !== 'Another employee' || result.data.email.id !== '') {
              throw new Error('Duplicate lookup exposed a name or ID outside the caller\'s employee scope');
            }
          } finally {
            await prisma.user_sessions.deleteMany({ where: { id: limitedSession.sessionId } });
          }
        }

        const duplicateEmailResponse = await fetch(`${baseUrl}/api/v1/employees/${target.id}`, {
          method: 'PATCH', headers: authHeaders, body: JSON.stringify({ email: duplicateEmail }),
        });
        if (duplicateEmailResponse.status !== 409) throw new Error(`Duplicate email should return 409; got ${duplicateEmailResponse.status}`);
        const duplicatePhoneResponse = await fetch(`${baseUrl}/api/v1/employees/${target.id}`, {
          method: 'PATCH', headers: authHeaders, body: JSON.stringify({ phone: '0123456789' }),
        });
        if (duplicatePhoneResponse.status !== 409) throw new Error(`Normalized duplicate phone should return 409; got ${duplicatePhoneResponse.status}`);
        const unchanged = await prisma.employees.findUnique({ where: { id: target.id }, select: { email: true, phone: true } });
        if (unchanged?.email !== target.email || unchanged.phone !== target.phone) {
          throw new Error('Rejected duplicate profile updates changed the employee record');
        }
      } finally {
        if (createdIds.length) {
          await prisma.audit_logs.deleteMany({ where: { entity_id: { in: createdIds } } });
          await prisma.user_role_assignments.deleteMany({ where: { email: { in: [duplicateEmail, `e2e_target_${suffix}@example.test`] } } });
          await prisma.employees.deleteMany({ where: { id: { in: createdIds } } });
        }
      }
    });

    await step('IT-Assets', 'GET /api/v1/it/management-data returns database-backed asset and ticket collections', async () => {
      const fallbackBranch = await prisma.branches.findFirst({ where: { deleted_at: null }, select: { id: true } });
      const branchId = adminAssignment?.app_roles?.branch_id ?? fallbackBranch?.id;
      const url = new URL(`${baseUrl}/api/v1/it/management-data`);
      if (branchId) url.searchParams.set('branchId', branchId);
      const res = await fetch(url, { headers: authHeaders });
      if (!res.ok) throw new Error(`IT management request returned HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
      const body = await res.json() as any;
      if (!body.success || !Array.isArray(body.data?.assets) || !Array.isArray(body.data?.tickets)) {
        throw new Error('IT management response is missing database-backed asset or ticket collections');
      }
      if (branchId && body.data.assets.some((asset: any) => asset.branch_id && asset.branch_id !== branchId)) {
        throw new Error('IT management response contains an asset from another branch');
      }
    });

    await step('IT-Assets', 'POST /api/v1/it/assets/assign-by-tags cannot assign another branch assets', async () => {
      const branches = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true }, take: 2 });
      if (branches.length < 2) throw new Error('At least two branches are required to verify cross-branch asset isolation');
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const localTag = `E2E_LOCAL_${suffix}`;
      const foreignTag = `E2E_FOREIGN_${suffix}`;
      let employeeId: string | null = null;
      const assetIds: string[] = [];
      try {
        const employee = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Asset User', email: `e2e_asset_${suffix}@example.test`, branch_id: branches[0].id },
          select: { id: true },
        });
        employeeId = employee.id;
        const [localAsset, foreignAsset] = await Promise.all([
          prisma.it_assets.create({ data: { name: 'E2E local asset', asset_tag: localTag, branch_id: branches[0].id }, select: { id: true } }),
          prisma.it_assets.create({ data: { name: 'E2E foreign asset', asset_tag: foreignTag, branch_id: branches[1].id }, select: { id: true } }),
        ]);
        assetIds.push(localAsset.id, foreignAsset.id);

        const response = await fetch(`${baseUrl}/api/v1/it/assets/assign-by-tags`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ employee_id: employee.id, asset_tags: [localTag, foreignTag] }),
        });
        if (!response.ok) throw new Error(`Asset assignment returned HTTP ${response.status}: ${(await response.text()).slice(0, 180)}`);
        const [updatedLocal, untouchedForeign] = await Promise.all([
          prisma.it_assets.findUnique({ where: { id: localAsset.id }, select: { employee_id: true } }),
          prisma.it_assets.findUnique({ where: { id: foreignAsset.id }, select: { employee_id: true } }),
        ]);
        if (updatedLocal?.employee_id !== employee.id || untouchedForeign?.employee_id) {
          throw new Error('Asset assignment did not preserve branch isolation');
        }
      } finally {
        if (assetIds.length) await prisma.it_assets.deleteMany({ where: { id: { in: assetIds } } });
        if (employeeId) await prisma.employees.deleteMany({ where: { id: employeeId } });
      }
    });

    await step('IT-Assets', 'IT asset create/update/delete persists via Prisma and rejects cross-branch employee links', async () => {
      const branches = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true }, take: 2 });
      if (branches.length < 2) throw new Error('At least two branches are required to verify IT asset branch authorization');
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let localEmployeeId: string | null = null;
      let foreignEmployeeId: string | null = null;
      let assetId: string | null = null;
      try {
        const [localEmployee, foreignEmployee] = await Promise.all([
          prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Local Asset', email: `e2e_asset_local_${suffix}@example.test`, branch_id: branches[0].id }, select: { id: true } }),
          prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Foreign Asset', email: `e2e_asset_foreign_${suffix}@example.test`, branch_id: branches[1].id }, select: { id: true } }),
        ]);
        localEmployeeId = localEmployee.id;
        foreignEmployeeId = foreignEmployee.id;

        const created = await fetch(`${baseUrl}/api/v1/it/assets`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({ name: 'E2E API Asset', asset_tag: `E2E_API_${suffix}`, branch_id: branches[0].id, employee_id: localEmployee.id }),
        });
        if (created.status !== 201) throw new Error(`Asset create returned HTTP ${created.status}: ${(await created.text()).slice(0, 180)}`);
        const createdBody = await created.json() as any;
        assetId = createdBody.data?.id;
        if (!assetId) throw new Error('Asset create response did not include the created record ID');
        const persisted = await prisma.it_assets.findUnique({ where: { id: assetId }, select: { branch_id: true, employee_id: true } });
        if (persisted?.branch_id !== branches[0].id || persisted.employee_id !== localEmployee.id) throw new Error('Created asset did not persist its branch and employee relation');

        const rejected = await fetch(`${baseUrl}/api/v1/it/assets/${assetId}`, {
          method: 'PATCH', headers: authHeaders, body: JSON.stringify({ employee_id: foreignEmployee.id }),
        });
        if (rejected.status !== 403) throw new Error(`Cross-branch employee assignment should return 403; got ${rejected.status}`);
        const afterRejected = await prisma.it_assets.findUnique({ where: { id: assetId }, select: { employee_id: true } });
        if (afterRejected?.employee_id !== localEmployee.id) throw new Error('Rejected cross-branch update changed the asset assignment');

        const updated = await fetch(`${baseUrl}/api/v1/it/assets/${assetId}`, {
          method: 'PATCH', headers: authHeaders, body: JSON.stringify({ description: 'Updated by database E2E' }),
        });
        if (!updated.ok) throw new Error(`Asset update returned HTTP ${updated.status}`);
        const afterUpdate = await prisma.it_assets.findUnique({ where: { id: assetId }, select: { description: true } });
        if (afterUpdate?.description !== 'Updated by database E2E') throw new Error('Asset update was not persisted');

        const removed = await fetch(`${baseUrl}/api/v1/it/assets/${assetId}`, { method: 'DELETE', headers: authHeaders });
        if (!removed.ok) throw new Error(`Asset delete returned HTTP ${removed.status}`);
        const afterDelete = await prisma.it_assets.findUnique({ where: { id: assetId }, select: { deleted_at: true } });
        if (!afterDelete?.deleted_at) throw new Error('Asset delete did not soft-delete the database record');
      } finally {
        if (assetId) await prisma.it_assets.deleteMany({ where: { id: assetId } });
        const employeeIds = [localEmployeeId, foreignEmployeeId].filter((id): id is string => Boolean(id));
        if (employeeIds.length) await prisma.employees.deleteMany({ where: { id: { in: employeeIds } } });
      }
    });
}
