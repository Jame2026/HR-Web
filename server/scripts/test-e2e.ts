/**
 * End-to-End (E2E) Test Suite for HR System API & Core Modules
 * 
 * Verifies:
 * 1. Health & Probes (/health, /health/ready)
 * 2. Swagger OpenAPI Documentation (/api/docs, /api/v1/docs.json)
 * 3. ZKTeco ADMS Hardware Terminal Handshake & Polling (/iclock/cdata, /iclock/getrequest)
 * 4. Auth & Security Guards (Unauthorized rejection)
 * 5. Terminal Admin Endpoints (/api/v1/terminal/dashboard, /api/v1/terminal/device-identifications)
 * 6. Missions Endpoints (/api/v1/missions/types, /api/v1/missions)
 * 7. Working Outside Endpoints (/api/v1/working-outside)
 * 8. Meeting Rooms Endpoints (/api/v1/hr/meeting-rooms/rooms, bookings)
 * 9. Role Permissions & Matrix Endpoints (/api/v1/auth/admin/app-roles, /api/v1/auth/admin/assignments)
 * 10. Organization Master Data: Employee Types, Employee Levels & Contract Types (CRUD)
 * 11. Workforce & Organization Structure (Employees, Branches, Departments, Divisions, Positions)
 * 12. Time, Leaves, Holidays & Lifecycle (Shifts, Leave Types, Holidays, Onboarding, Offboarding)
 *
 * Usage:
 *   npx tsx scripts/test-e2e.ts
 *   or: BASE_URL=http://localhost:4000 npx tsx scripts/test-e2e.ts
 */

import { createApp } from '../app.js';
import { prisma } from '../config/database.js';
import { tokenService } from '../services/token.service.js';
import type { Server } from 'http';

interface TestResult {
  module: string;
  name: string;
  passed: boolean;
  durationMs: number;
  error?: string;
  details?: unknown;
}

const results: TestResult[] = [];

async function step(module: string, name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    const durationMs = Date.now() - start;
    results.push({ module, name, passed: true, durationMs });
    console.log(`  ✓ [${module}] ${name} (${durationMs}ms)`);
  } catch (err: any) {
    const durationMs = Date.now() - start;
    results.push({ module, name, passed: false, durationMs, error: err?.message || String(err) });
    console.error(`  ✗ [${module}] ${name} (${durationMs}ms)`);
    console.error(`    Error: ${err?.message || err}`);
  }
}

async function main() {
  console.log('\n======================================================');
  console.log('   🚀 HR SYSTEM END-TO-END (E2E) TEST SUITE');
  console.log('======================================================\n');

  let server: Server | null = null;
  let baseUrl = process.env.BASE_URL;
  let cleanSessionId: string | null = null;
  let createdMissionId = '';
  let createdMissionBranchId: string | null = null;

  if (!baseUrl) {
    console.log('Initializing in-memory Express server for E2E tests...');
    const app = createApp();
    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to obtain test server address');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
    console.log(`Test server running at: ${baseUrl}\n`);
  } else {
    console.log(`Connecting to existing server at: ${baseUrl}\n`);
  }

  try {
    // -------------------------------------------------------------------------
    // 1. Health & Probes
    // -------------------------------------------------------------------------
    console.log('▶ [1/13] Checking System Health & Probes...');
    await step('Health', 'GET /health responds with 200 and healthy status', async () => {
      const res = await fetch(`${baseUrl}/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as any;
      if (!body.status && !body.success) throw new Error('Body does not indicate healthy status');
    });

    await step('Health', 'GET /health/ready responds with 200', async () => {
      const res = await fetch(`${baseUrl}/health/ready`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    });

    // -------------------------------------------------------------------------
    // 2. Swagger & OpenAPI Documentation
    // -------------------------------------------------------------------------
    console.log('\n▶ [2/13] Checking API Documentation (OpenAPI / Swagger)...');
    await step('Docs', 'GET /api/docs serves Swagger UI', async () => {
      const res = await fetch(`${baseUrl}/api/docs/`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text.includes('Swagger UI') && !text.includes('swagger-ui')) {
        throw new Error('Swagger UI HTML not found');
      }
    });

    await step('Docs', 'GET /api/v1/docs.json exposes OpenAPI specification with Employee Types & Levels', async () => {
      const res = await fetch(`${baseUrl}/api/v1/docs.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const spec = (await res.json()) as any;
      if (!spec.paths['/terminal/dashboard']) throw new Error('Missing /terminal/dashboard in OpenAPI spec');
      if (!spec.paths['/missions']) throw new Error('Missing /missions in OpenAPI spec');
      const missionCommentSchema = spec.paths['/missions/{id}/comments']?.post?.requestBody?.content?.['application/json']?.schema;
      if (missionCommentSchema?.properties?.content?.minLength !== 1 || missionCommentSchema?.properties?.content?.maxLength !== 5000) {
        throw new Error('Mission comment request validation is missing from the OpenAPI spec');
      }
      if (!spec.paths['/working-outside']) throw new Error('Missing /working-outside in OpenAPI spec');
      if (!spec.paths['/hr/meeting-rooms/rooms']) throw new Error('Missing /hr/meeting-rooms/rooms in OpenAPI spec');
      if (!spec.paths['/auth/admin/app-roles']) throw new Error('Missing /auth/admin/app-roles in OpenAPI spec');
      if (!spec.paths['/reference/employee-types']) throw new Error('Missing /reference/employee-types in OpenAPI spec');
      if (!spec.paths['/organization/employee-types']) throw new Error('Missing /organization/employee-types in OpenAPI spec');
      if (!spec.paths['/organization/employee-levels']) throw new Error('Missing /organization/employee-levels in OpenAPI spec');
      if (!spec.paths['/organization/contract-types']) throw new Error('Missing /organization/contract-types in OpenAPI spec');
    });

    // -------------------------------------------------------------------------
    // 3. Hardware Biometric Terminal (ZKTeco ADMS) Protocol
    // -------------------------------------------------------------------------
    console.log('\n▶ [3/13] Checking ZKTeco ADMS Terminal Protocol...');
    await step('Terminal-ADMS', 'GET /iclock/cdata responds to device handshake', async () => {
      const res = await fetch(`${baseUrl}/iclock/cdata?SN=TTQ5255000213`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text.includes('GET OPTION FROM:')) throw new Error(`Unexpected ADMS response: ${text}`);
    });

    await step('Terminal-ADMS', 'GET /iclock/getrequest responds with device heartbeat', async () => {
      const res = await fetch(`${baseUrl}/iclock/getrequest?SN=TTQ5255000213`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text.startsWith('OK') && !text.includes(':')) throw new Error(`Unexpected heartbeat response: ${text}`);
    });

    // -------------------------------------------------------------------------
    // 4. Security & Authentication Guard Checks
    // -------------------------------------------------------------------------
    console.log('\n▶ [4/13] Checking Security Guards & Unauthorized Rejection...');
    await step('Auth-Guards', 'GET /api/v1/auth/me rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/me`);
      if (res.status !== 401) throw new Error(`Expected HTTP 401 but got ${res.status}`);
    });

    await step('Auth-Guards', 'GET /api/v1/terminal/dashboard rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/terminal/dashboard`);
      if (res.status !== 401) throw new Error(`Expected HTTP 401 but got ${res.status}`);
    });

    await step('Auth-Guards', 'GET /api/v1/missions rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions`);
      if (res.status !== 401) throw new Error(`Expected HTTP 401 but got ${res.status}`);
    });

    await step('Auth-Guards', 'GET /api/v1/working-outside rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/working-outside`);
      if (res.status !== 401) throw new Error(`Expected HTTP 401 but got ${res.status}`);
    });

    await step('Auth-Guards', 'GET /api/v1/it/management-data rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/it/management-data`);
      if (res.status !== 401) throw new Error(`Expected HTTP 401 but got ${res.status}`);
    });

    // Generate an authentic test admin token using an assigned Admin user
    console.log('Generating valid Admin session for authenticated tests...');
    let adminToken = '';
    const adminAssignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, app_roles: { is_admin: true } },
      include: { app_roles: true },
    }) || await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null },
      include: { app_roles: true },
    });

    let adminUserId = adminAssignment?.user_id;
    let adminEmail = adminAssignment?.email;

    if (!adminUserId) {
      const u = await prisma.users.findFirst({ where: { deleted_at: null } });
      if (!u) throw new Error('No active user found in auth.users database to run authenticated E2E tests');
      adminUserId = u.id;
      adminEmail = u.email ?? undefined;
    }

    const testSession = await tokenService.createSession(
      { id: adminUserId, email: adminEmail ?? undefined },
      'E2E-Test-Runner',
      '127.0.0.1'
    );
    adminToken = testSession.accessToken;
    cleanSessionId = testSession.sessionId;

    const authHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    await step('Profile', 'GET /api/v1/employees/me/profile-data returns the authenticated profile from Prisma', async () => {
      const res = await fetch(`${baseUrl}/api/v1/employees/me/profile-data`, { headers: authHeaders });
      if (!res.ok) throw new Error(`Profile request returned HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
      const body = await res.json() as any;
      if (!body.success || !body.data || !Array.isArray(body.data.directReports)) {
        throw new Error('Profile response is missing the standard API envelope or direct reports list');
      }
      if (body.data.employee && typeof body.data.employee.id !== 'string') {
        throw new Error('Profile employee record is missing its database ID');
      }
    });

    await step('Profile', 'PATCH /api/v1/employees/:id persists profile name and linked account display name atomically', async () => {
      const email = `e2e_profile_${Date.now()}_${Math.random().toString(36).slice(2, 7)}@example.test`;
      let employeeId: string | null = null;
      let assignmentId: bigint | null = null;
      try {
        const employee = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Before', email, branch_id: adminAssignment?.app_roles?.branch_id ?? null },
          select: { id: true },
        });
        employeeId = employee.id;
        const assignment = await prisma.user_role_assignments.create({
          data: { email, display_name: 'E2E Before', role_id: adminAssignment?.role_id ?? null },
          select: { id: true },
        });
        assignmentId = assignment.id;

        const response = await fetch(`${baseUrl}/api/v1/employees/${employee.id}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ first_name: 'E2E', last_name: 'After' }),
        });
        if (!response.ok) throw new Error(`Employee update returned HTTP ${response.status}: ${(await response.text()).slice(0, 180)}`);
        const [updatedEmployee, updatedAssignment] = await Promise.all([
          prisma.employees.findUnique({ where: { id: employee.id }, select: { first_name: true, last_name: true } }),
          prisma.user_role_assignments.findUnique({ where: { id: assignment.id }, select: { display_name: true } }),
        ]);
        if (updatedEmployee?.last_name !== 'After' || updatedAssignment?.display_name !== 'After E2E') {
          throw new Error('Employee and linked account profile values were not both persisted');
        }
      } finally {
        if (employeeId) await prisma.audit_logs.deleteMany({ where: { entity_id: employeeId } });
        if (assignmentId) await prisma.user_role_assignments.deleteMany({ where: { id: assignmentId } });
        if (employeeId) await prisma.employees.deleteMany({ where: { id: employeeId } });
      }
    });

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

    // -------------------------------------------------------------------------
    // 5. Documents: branch-scoped Prisma persistence and CRUD
    // -------------------------------------------------------------------------
    console.log('\n▶ [5/13] Checking Documents & Folder Persistence...');
    await step('Documents', 'document folder create/list/update/delete round-trips through Prisma', async () => {
      const folderId = `e2e_folder_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const childId = `${folderId}_child`;
      const branchId = adminAssignment?.app_roles?.branch_id ?? null;
      let created = false;

      try {
        const create = await fetch(`${baseUrl}/api/v1/document-folders`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            id: folderId,
            name: 'E2E Document Folder',
            description: 'Temporary folder created by the E2E test',
            icon: 'ri-folder-line',
            color: 'blue',
            bg: 'bg-blue-50',
            parent_id: null,
            branch_id: branchId,
          }),
        });
        if (create.status !== 201) throw new Error(`Folder create returned HTTP ${create.status}: ${(await create.text()).slice(0, 180)}`);
        created = true;

        const listUrl = new URL(`${baseUrl}/api/v1/documents`);
        if (branchId) listUrl.searchParams.set('branchId', branchId);
        const list = await fetch(listUrl, { headers: authHeaders });
        if (!list.ok) throw new Error(`Document list returned HTTP ${list.status}`);
        const library = await list.json() as any;
        const listed = library.data?.folders?.find((folder: any) => folder.id === folderId);
        if (!listed || listed.label !== 'E2E Document Folder') throw new Error('Created folder was not returned by the database-backed library list');

        const update = await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ name: 'E2E Updated Folder', description: 'Updated by E2E', icon: 'ri-folder-line', color: 'green', bg: 'bg-green-50', parent_id: null }),
        });
        if (!update.ok) throw new Error(`Folder update returned HTTP ${update.status}: ${(await update.text()).slice(0, 180)}`);
        const updated = await update.json() as any;
        if (updated.data?.label !== 'E2E Updated Folder') throw new Error('Folder update response did not contain the persisted name');

        const child = await fetch(`${baseUrl}/api/v1/document-folders`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ id: childId, name: 'E2E Child Folder', description: null, icon: 'ri-folder-line', color: 'blue', bg: 'bg-blue-50', parent_id: folderId, branch_id: branchId }),
        });
        if (child.status !== 201) throw new Error(`Same-branch child folder returned HTTP ${child.status}: ${(await child.text()).slice(0, 180)}`);
        const cycle = await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ name: 'E2E Updated Folder', description: 'Updated by E2E', icon: 'ri-folder-line', color: 'green', bg: 'bg-green-50', parent_id: childId }),
        });
        if (cycle.status !== 409) throw new Error(`Folder cycle update returned HTTP ${cycle.status}; expected 409`);
        const deleteChild = await fetch(`${baseUrl}/api/v1/document-folders/${childId}`, { method: 'DELETE', headers: authHeaders });
        if (!deleteChild.ok) throw new Error(`Child folder cleanup returned HTTP ${deleteChild.status}`);

        const remove = await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, { method: 'DELETE', headers: authHeaders });
        if (!remove.ok) throw new Error(`Folder delete returned HTTP ${remove.status}: ${(await remove.text()).slice(0, 180)}`);
        created = false;
        const afterDelete = await fetch(listUrl, { headers: authHeaders });
        const remaining = await afterDelete.json() as any;
        if (remaining.data?.folders?.some((folder: any) => folder.id === folderId)) throw new Error('Deleted folder remained in the library list');
      } finally {
        if (created) {
          await fetch(`${baseUrl}/api/v1/document-folders/${childId}`, { method: 'DELETE', headers: authHeaders }).catch(() => undefined);
          await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, { method: 'DELETE', headers: authHeaders }).catch(() => undefined);
        }
      }
    });
    await step('Documents', 'document create/list/download/delete preserves branch scope and count', async () => {
      const branchId = adminAssignment?.app_roles?.branch_id ?? null;
      let documentId: string | null = null;
      const listUrl = new URL(`${baseUrl}/api/v1/documents`);
      if (branchId) listUrl.searchParams.set('branchId', branchId);

      try {
        const create = await fetch(`${baseUrl}/api/v1/documents`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            title: `E2E Document ${Date.now()}`,
            category: 'policy',
            description: 'Temporary document created by the E2E suite',
            file_name: 'e2e-document.txt',
            file_type: 'PDF',
            file_size: 1024,
            file_url: 'https://example.test/e2e-document.txt',
            visibility: 'all',
            branch_id: branchId,
          }),
        });
        if (create.status !== 201) throw new Error(`Document create returned HTTP ${create.status}: ${(await create.text()).slice(0, 1400)}`);
        const created = await create.json() as any;
        documentId = created.data?.id;
        if (!documentId) throw new Error('Document create response did not include its persisted ID');

        const list = await fetch(listUrl, { headers: authHeaders });
        const library = await list.json() as any;
        const listed = library.data?.documents?.find((document: any) => document.id === documentId);
        if (!listed || listed.file_size_kb !== 1) throw new Error('Document list did not return the created record with normalized size');

        const download = await fetch(`${baseUrl}/api/v1/documents/${documentId}/download`, { method: 'POST', headers: authHeaders });
        if (!download.ok) throw new Error(`Download tracking returned HTTP ${download.status}: ${(await download.text()).slice(0, 180)}`);
        const count = await download.json() as any;
        if (count.data?.download_count !== 1) throw new Error('Download count was not atomically incremented');

        const remove = await fetch(`${baseUrl}/api/v1/documents/${documentId}`, { method: 'DELETE', headers: authHeaders });
        if (!remove.ok) throw new Error(`Document delete returned HTTP ${remove.status}: ${(await remove.text()).slice(0, 180)}`);
        documentId = null;
        const afterDelete = await fetch(listUrl, { headers: authHeaders });
        const remaining = await afterDelete.json() as any;
        if (remaining.data?.documents?.some((document: any) => document.id === created.data.id)) throw new Error('Soft-deleted document remained in the active library list');
      } finally {
        if (documentId) {
          await fetch(`${baseUrl}/api/v1/documents/${documentId}`, { method: 'DELETE', headers: authHeaders }).catch(() => undefined);
        }
      }
    });

    // -------------------------------------------------------------------------
    // 6. Terminal Administration Endpoints
    // -------------------------------------------------------------------------
    console.log('\n▶ [6/13] Checking Terminal Administration Endpoints...');
    await step('Terminal', 'GET /api/v1/terminal/dashboard loads devices, locations and employees', async () => {
      const res = await fetch(`${baseUrl}/api/v1/terminal/dashboard`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !json.data?.devices) throw new Error('Response missing devices array');
    });

    await step('Terminal', 'GET /api/v1/terminal/device-identifications returns registered WebAuthn credentials', async () => {
      const res = await fetch(`${baseUrl}/api/v1/terminal/device-identifications`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Response is not an array of identifications');
    });

    // -------------------------------------------------------------------------
    // 6. Missions & Working Outside Endpoints
    // -------------------------------------------------------------------------
    console.log('\n▶ [7/13] Checking Missions & Working Outside Endpoints...');
    await step('Missions', 'GET /api/v1/missions/types returns mission type presets', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions/types`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of mission types');
    });

    await step('Missions', 'PUT /api/v1/missions/types validates input and restricts edits to administrators', async () => {
      const key = 'mission_types';
      const original = await prisma.system_settings.findUnique({ where: { key }, select: { value: true, type: true } });
      const savedTypes = [{ id: `e2e_${Date.now()}`, code: 'E2E', name: 'E2E Mission Type', remark: 'Temporary API test', status: 'Active' }];
      try {
        const nonAdmin = await prisma.user_role_assignments.findFirst({
          where: { deleted_at: null, user_id: { not: null }, app_roles: { is_admin: false } },
          select: { user_id: true, email: true },
        });
        if (!nonAdmin?.user_id) throw new Error('A non-admin account is required to verify mission type authorization');
        const nonAdminSession = await tokenService.createSession({ id: nonAdmin.user_id, email: nonAdmin.email }, 'E2E-Non-Admin', '127.0.0.1');
        try {
          const denied = await fetch(`${baseUrl}/api/v1/missions/types`, {
            method: 'PUT', headers: { ...authHeaders, Authorization: `Bearer ${nonAdminSession.accessToken}` },
            body: JSON.stringify(savedTypes),
          });
          if (denied.status !== 403) throw new Error(`Non-admin mission type update should return 403; got ${denied.status}`);
        } finally {
          await prisma.user_sessions.deleteMany({ where: { id: nonAdminSession.sessionId } });
        }

        const invalid = await fetch(`${baseUrl}/api/v1/missions/types`, {
          method: 'PUT', headers: authHeaders,
          body: JSON.stringify([savedTypes[0], savedTypes[0]]),
        });
        if (invalid.status !== 400) throw new Error(`Duplicate mission type IDs should return 400; got ${invalid.status}`);

        const update = await fetch(`${baseUrl}/api/v1/missions/types`, {
          method: 'PUT', headers: authHeaders, body: JSON.stringify(savedTypes),
        });
        if (!update.ok) throw new Error(`Admin mission type update returned HTTP ${update.status}: ${(await update.text()).slice(0, 180)}`);
        const read = await fetch(`${baseUrl}/api/v1/missions/types`, { headers: authHeaders });
        const result = await read.json() as any;
        if (!read.ok || !result.data?.some((type: any) => type.id === savedTypes[0].id)) throw new Error('Mission type update was not persisted and readable');
      } finally {
        if (original) {
          await prisma.system_settings.update({ where: { key }, data: { value: original.value, type: original.type } });
        } else {
          await prisma.system_settings.deleteMany({ where: { key } });
        }
      }
    });

    await step('Missions', 'GET /api/v1/missions returns mission list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions?is_outside_work=any`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of missions');
    });

    await step('Missions', 'scheduled task batches validate branch membership and persist both mission and outside-work rows', async () => {
      const branches = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true }, take: 2 });
      if (branches.length < 2) throw new Error('At least two branches are required to verify scheduled-task branch isolation');
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const missionTitle = `E2E Scheduled Mission ${suffix}`;
      const outsideTitle = `E2E Scheduled Outside ${suffix}`;
      const impersonatedTitle = `E2E Invalid Scheduled ${suffix}`;
      const employeeIds: string[] = [];
      try {
        const [local, foreign] = await Promise.all([
          prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Scheduled Local', email: `e2e_sched_local_${suffix}@example.test`, branch_id: branches[0].id }, select: { id: true } }),
          prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Scheduled Foreign', email: `e2e_sched_foreign_${suffix}@example.test`, branch_id: branches[1].id }, select: { id: true } }),
        ]);
        employeeIds.push(local.id, foreign.id);
        const payload = (title: string, targets: string[], outsideWork: boolean) => ({
          employeeIds: targets, branchId: branches[0].id, title, description: 'Temporary scheduled-task E2E', outsideWork,
          missionType: 'Meeting', missionFor: 'daily', fromDate: '2026-11-03', toDate: '2026-11-03',
          fromTime: null, toTime: null, totalDays: 1, remark: null, attachmentUrl: null, attachmentName: null,
        });

        const rejected = await fetch(`${baseUrl}/api/v1/missions/scheduled-task`, {
          method: 'POST', headers: authHeaders, body: JSON.stringify(payload(impersonatedTitle, [local.id, foreign.id], false)),
        });
        if (rejected.status !== 403) throw new Error(`Cross-branch scheduled batch should return 403; got ${rejected.status}`);
        const rejectedRows = await prisma.missions.count({ where: { title: impersonatedTitle } });
        if (rejectedRows) throw new Error('Rejected scheduled batch partially persisted mission rows');

        const missionResponse = await fetch(`${baseUrl}/api/v1/missions/scheduled-task`, {
          method: 'POST', headers: authHeaders, body: JSON.stringify(payload(missionTitle, [local.id], false)),
        });
        if (missionResponse.status !== 201) throw new Error(`Scheduled mission returned HTTP ${missionResponse.status}: ${(await missionResponse.text()).slice(0, 180)}`);
        const missionRows = await prisma.missions.findMany({ where: { title: missionTitle }, select: { employee_id: true, branch_id: true } });
        if (missionRows.length !== 1 || missionRows[0].employee_id !== local.id || missionRows[0].branch_id !== branches[0].id) {
          throw new Error('Scheduled mission batch did not persist the expected branch-scoped row');
        }

        const outsideResponse = await fetch(`${baseUrl}/api/v1/missions/scheduled-task`, {
          method: 'POST', headers: authHeaders, body: JSON.stringify(payload(outsideTitle, [local.id], true)),
        });
        if (outsideResponse.status !== 201) throw new Error(`Scheduled outside-work request returned HTTP ${outsideResponse.status}`);
        const outsideRows = await prisma.working_outside.findMany({ where: { title: outsideTitle }, select: { employee_id: true, branch_id: true } });
        if (outsideRows.length !== 1 || outsideRows[0].employee_id !== local.id || outsideRows[0].branch_id !== branches[0].id) {
          throw new Error('Scheduled outside-work batch did not persist the expected branch-scoped row');
        }
      } finally {
        await prisma.missions.deleteMany({ where: { title: { in: [missionTitle, impersonatedTitle] } } });
        await prisma.working_outside.deleteMany({ where: { title: outsideTitle } });
        if (employeeIds.length) await prisma.employees.deleteMany({ where: { id: { in: employeeIds } } });
      }
    });

    await step('Missions', 'POST /api/v1/missions creates a new mission', async () => {
      const anyEmployee = await prisma.employees.findFirst({ where: { deleted_at: null } });
      if (!anyEmployee) throw new Error('No employee found for mission creation');
      const res = await fetch(`${baseUrl}/api/v1/missions`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          assigned_to: anyEmployee.id,
          assigned_by: anyEmployee.id,
          title: 'E2E Temporary Test Mission',
          mission_type: 'Meeting',
          mission_for: 'hourly',
          status: 'todo',
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !json.data?.id) throw new Error('Failed to create mission');
      createdMissionId = json.data.id;
      createdMissionBranchId = anyEmployee.branch_id;
    });

    await step('Missions', 'GET /api/v1/missions filters and returns the persisted mission', async () => {
      const owner = await prisma.missions.findUnique({ where: { id: createdMissionId }, select: { employee_id: true } });
      if (!owner) throw new Error('Created mission was not persisted');
      const res = await fetch(`${baseUrl}/api/v1/missions?employeeId=${owner.employee_id}`, { headers: authHeaders });
      if (!res.ok) throw new Error(`Mission list returned HTTP ${res.status}`);
      const json = await res.json() as any;
      if (!json.success || !json.data?.some((mission: any) => mission.id === createdMissionId)) {
        throw new Error('Mission list did not return the created record');
      }
    });

    await step('Missions', 'PATCH /api/v1/missions/:id updates the mission in Prisma', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions/${createdMissionId}`, {
        method: 'PATCH', headers: authHeaders,
        body: JSON.stringify({ title: 'E2E Updated Mission', status: 'in_progress' }),
      });
      if (!res.ok) throw new Error(`Mission update returned HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
      const persisted = await prisma.missions.findUnique({ where: { id: createdMissionId }, select: { title: true, status: true } });
      if (persisted?.title !== 'E2E Updated Mission' || persisted.status !== 'in_progress') {
        throw new Error('Mission update did not persist title and status');
      }
    });

    await step('Missions', 'PATCH /api/v1/missions/:id rejects team members from another branch', async () => {
      const employees = await prisma.employees.findMany({ where: { deleted_at: null }, select: { id: true, branch_id: true } });
      const foreignEmployee = employees.find((employee) => employee.branch_id !== createdMissionBranchId);
      if (!foreignEmployee) throw new Error('No employee from another branch is available for the mission isolation check');
      const res = await fetch(`${baseUrl}/api/v1/missions/${createdMissionId}`, {
        method: 'PATCH', headers: authHeaders, body: JSON.stringify({ team_employee_ids: [foreignEmployee.id] }),
      });
      if (res.status !== 403) throw new Error(`Cross-branch mission team update should return 403; got ${res.status}`);
      const persisted = await prisma.missions.findUnique({ where: { id: createdMissionId }, select: { team_employee_ids: true } });
      if (Array.isArray(persisted?.team_employee_ids) && persisted.team_employee_ids.includes(foreignEmployee.id)) {
        throw new Error('Rejected cross-branch update added a foreign employee to the mission team');
      }
    });

    await step('Missions', 'mission comments validate input and persist through Prisma', async () => {
      const invalid = await fetch(`${baseUrl}/api/v1/missions/${createdMissionId}/comments`, {
        method: 'POST', headers: authHeaders, body: JSON.stringify({ content: '   ' }),
      });
      if (invalid.status !== 400) throw new Error(`Blank mission comment should return 400; got ${invalid.status}`);

      const content = `E2E comment ${Date.now()}`;
      const added = await fetch(`${baseUrl}/api/v1/missions/${createdMissionId}/comments`, {
        method: 'POST', headers: authHeaders, body: JSON.stringify({ content }),
      });
      if (!added.ok) throw new Error(`Adding mission comment returned HTTP ${added.status}: ${(await added.text()).slice(0, 180)}`);
      const comments = await prisma.system_settings.findUnique({
        where: { key: `mission_comments:${createdMissionId}` }, select: { value: true },
      });
      const saved = comments?.value ? JSON.parse(comments.value) : [];
      if (!Array.isArray(saved) || !saved.some((comment: any) => comment.content === content)) {
        throw new Error('Mission comment was not persisted in Prisma');
      }
      const listed = await fetch(`${baseUrl}/api/v1/missions/${createdMissionId}/comments`, { headers: authHeaders });
      const listedJson = await listed.json() as any;
      if (!listed.ok || !listedJson.data?.some((comment: any) => comment.content === content)) {
        throw new Error('Mission comments GET did not return the persisted comment');
      }
    });

    await step('Missions', 'DELETE /api/v1/missions/:id deletes the mission', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions/${createdMissionId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success) throw new Error('Failed to delete mission');
      const deleted = await prisma.missions.findUnique({ where: { id: createdMissionId }, select: { deleted_at: true } });
      if (!deleted?.deleted_at) throw new Error('Mission delete did not soft-delete the database row');
    });

    await step('WorkingOutside', 'GET /api/v1/working-outside returns outside work records', async () => {
      const res = await fetch(`${baseUrl}/api/v1/working-outside`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of outside work records');
    });

    await step('WorkingOutside', 'outside-work create/list/check-in/check-out/delete persists and prevents duplicate transitions', async () => {
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let employeeId: string | null = null;
      let recordId: string | null = null;
      try {
        const employee = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Outside Work', email: `e2e_outside_${suffix}@example.test`, branch_id: adminAssignment?.app_roles?.branch_id ?? null },
          select: { id: true },
        });
        employeeId = employee.id;
        const create = await fetch(`${baseUrl}/api/v1/working-outside`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({ employeeId: employee.id, title: 'E2E Outside Visit', workDate: '2026-11-03', latitude: 11.5564, longitude: 104.9282, requestApproval: false }),
        });
        if (create.status !== 201) throw new Error(`Outside-work create returned HTTP ${create.status}: ${(await create.text()).slice(0, 180)}`);
        const created = await create.json() as any;
        recordId = created.data?.id;
        if (!recordId) throw new Error('Outside-work create did not return a database record ID');

        const list = await fetch(`${baseUrl}/api/v1/working-outside?employeeId=${employee.id}`, { headers: authHeaders });
        const listed = await list.json() as any;
        if (!list.ok || !listed.data?.some((row: any) => row.id === recordId)) throw new Error('Outside-work list did not return the created row');

        const checkIn = await fetch(`${baseUrl}/api/v1/working-outside/check-in`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({ record_id: recordId, latitude: 11.5564, longitude: 104.9282 }),
        });
        if (!checkIn.ok) throw new Error(`Outside-work check-in returned HTTP ${checkIn.status}: ${(await checkIn.text()).slice(0, 180)}`);
        const afterCheckIn = await prisma.working_outside.findUnique({ where: { id: recordId }, select: { work_status: true, work_checked_in_at: true } });
        if (afterCheckIn?.work_status !== 'checked_in' || !afterCheckIn.work_checked_in_at) throw new Error('Check-in state was not persisted');

        const duplicateCheckIn = await fetch(`${baseUrl}/api/v1/working-outside/check-in`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({ record_id: recordId, latitude: 11.5564, longitude: 104.9282 }),
        });
        if (duplicateCheckIn.status !== 400) throw new Error(`Duplicate check-in should return 400; got ${duplicateCheckIn.status}`);

        const checkOut = await fetch(`${baseUrl}/api/v1/working-outside/check-out`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({ record_id: recordId, latitude: 11.5565, longitude: 104.9283 }),
        });
        if (!checkOut.ok) throw new Error(`Outside-work check-out returned HTTP ${checkOut.status}: ${(await checkOut.text()).slice(0, 180)}`);
        const afterCheckOut = await prisma.working_outside.findUnique({ where: { id: recordId }, select: { work_status: true, status: true, work_checked_out_at: true } });
        if (afterCheckOut?.work_status !== 'checked_out' || afterCheckOut.status !== 'done' || !afterCheckOut.work_checked_out_at) {
          throw new Error('Check-out state was not persisted');
        }

        const remove = await fetch(`${baseUrl}/api/v1/working-outside/${recordId}`, { method: 'DELETE', headers: authHeaders });
        if (!remove.ok) throw new Error(`Outside-work delete returned HTTP ${remove.status}`);
        const afterDelete = await prisma.working_outside.findUnique({ where: { id: recordId }, select: { deleted_at: true } });
        if (!afterDelete?.deleted_at) throw new Error('Outside-work record was not soft-deleted');
      } finally {
        if (recordId) await prisma.working_outside.deleteMany({ where: { id: recordId } });
        if (employeeId) await prisma.employees.deleteMany({ where: { id: employeeId } });
      }
    });

    await step('WorkingOutside', 'non-admin users cannot submit outside-work requests for another employee', async () => {
      const nonAdmin = await prisma.user_role_assignments.findFirst({
        where: { deleted_at: null, user_id: { not: null }, app_roles: { is_admin: false } },
        select: { user_id: true, email: true },
      });
      if (!nonAdmin?.user_id) throw new Error('A non-admin account is required to verify outside-work request authorization');
      const employee = await prisma.employees.findFirst({
        where: {
          deleted_at: null,
          ...(nonAdmin.email ? { email: { not: nonAdmin.email, mode: 'insensitive' } } : { id: { not: nonAdmin.user_id } }),
        },
        select: { id: true },
      });
      if (!employee) throw new Error('Another active employee is required to verify request impersonation is denied');
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const session = await tokenService.createSession({ id: nonAdmin.user_id, email: nonAdmin.email }, 'E2E-Outside-Request-Non-Admin', '127.0.0.1');
      try {
        const denied = await fetch(`${baseUrl}/api/v1/working-outside`, {
          method: 'POST',
          headers: { ...authHeaders, Authorization: `Bearer ${session.accessToken}` },
          body: JSON.stringify({ employeeId: employee.id, title: `E2E Impersonation ${suffix}`, workDate: '2026-11-03', requestApproval: true }),
        });
        if (denied.status !== 403) throw new Error(`Non-admin request for another employee should return 403; got ${denied.status}`);
        const persisted = await prisma.working_outside.count({ where: { title: `E2E Impersonation ${suffix}` } });
        if (persisted !== 0) throw new Error('Denied outside-work request unexpectedly persisted a database row');
      } finally {
        await prisma.user_sessions.deleteMany({ where: { id: session.sessionId } });
      }
    });

    await step('WorkingOutside', 'non-admin users can submit approval requests for their own employee profile', async () => {
      const nonAdmins = await prisma.user_role_assignments.findMany({
        where: { deleted_at: null, user_id: { not: null }, app_roles: { is_admin: false } },
        select: { user_id: true, email: true },
        take: 100,
      });
      let nonAdmin: (typeof nonAdmins)[number] | undefined;
      let employee: { id: string } | null = null;
      for (const candidate of nonAdmins) {
        if (!candidate.user_id) continue;
        const linked = await prisma.employees.findFirst({
          where: {
            deleted_at: null,
            OR: [
              { id: candidate.user_id },
              ...(candidate.email ? [{ email: { equals: candidate.email, mode: 'insensitive' as const } }] : []),
            ],
          },
          select: { id: true },
        });
        if (linked) { nonAdmin = candidate; employee = linked; break; }
      }
      if (!nonAdmin?.user_id || !employee) throw new Error('No non-admin account is linked to an active employee profile for self-service verification');
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const title = `E2E Self Request ${suffix}`;
      const session = await tokenService.createSession({ id: nonAdmin.user_id, email: nonAdmin.email }, 'E2E-Outside-Request-Self', '127.0.0.1');
      let recordId: string | null = null;
      try {
        const response = await fetch(`${baseUrl}/api/v1/working-outside`, {
          method: 'POST',
          headers: { ...authHeaders, Authorization: `Bearer ${session.accessToken}` },
          body: JSON.stringify({ employeeId: employee.id, title, workDate: '2026-11-03', requestApproval: true }),
        });
        if (response.status !== 201) throw new Error(`Own outside-work request returned HTTP ${response.status}: ${(await response.text()).slice(0, 180)}`);
        const json = await response.json() as any;
        recordId = json.data?.id;
        const persisted = recordId ? await prisma.working_outside.findUnique({
          where: { id: recordId }, select: { employee_id: true, status: true, title: true },
        }) : null;
        if (!persisted || persisted.employee_id !== employee.id || persisted.status !== 'blocked' || persisted.title !== title) {
          throw new Error('Own outside-work approval request did not persist with the expected employee and pending status');
        }
      } finally {
        if (recordId) await prisma.working_outside.deleteMany({ where: { id: recordId } });
        await prisma.user_sessions.deleteMany({ where: { id: session.sessionId } });
      }
    });

    // -------------------------------------------------------------------------
    // 7. Meeting Rooms Endpoints
    // -------------------------------------------------------------------------
    console.log('\n▶ [8/13] Checking Meeting Rooms Endpoints...');
    await step('MeetingRooms', 'GET /api/v1/hr/meeting-rooms/rooms returns meeting room list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/hr/meeting-rooms/rooms`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of rooms');
    });

    await step('MeetingRooms', 'GET /api/v1/meeting-rooms/rooms (alias) returns meeting room list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/meeting-rooms/rooms`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of rooms');
    });

    await step('MeetingRooms', 'GET /api/v1/hr/meeting-rooms/bookings returns bookings and schedule', async () => {
      const res = await fetch(`${baseUrl}/api/v1/hr/meeting-rooms/bookings?from=2026-11-01&to=2026-11-30`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !json.data?.rooms || !Array.isArray(json.data?.bookings)) {
        throw new Error('Expected data with rooms and bookings arrays');
      }
    });

    // -------------------------------------------------------------------------
    // 8. Role Permissions & Matrix Endpoints
    // -------------------------------------------------------------------------
    console.log('\n▶ [9/13] Checking Role Permissions & Matrix Endpoints...');
    await step('Roles', 'GET /api/v1/auth/admin/app-roles returns role list with permissions', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/admin/app-roles`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of app-roles');
      const sample = json.data[0];
      if (!sample || !Array.isArray(sample.allowed_modules)) {
        throw new Error('Role object missing allowed_modules array');
      }
    });

    await step('Roles', 'GET /api/v1/auth/admin/assignments returns user-role assignments', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/admin/assignments`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of assignments');
    });

    // -------------------------------------------------------------------------
    // 9. Employee Types & Employee Levels Endpoints
    // -------------------------------------------------------------------------
    console.log('\n▶ [10/13] Checking Employee Types, Levels & Contract Types Endpoints...');
    
    // Employee Types
    await step('EmployeeTypes', 'GET /api/v1/reference/employee-types returns employee types list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/employee-types`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of employee types');
      if (json.data.length === 0) throw new Error('Employee types table is empty');
    });

    await step('EmployeeTypes', 'GET /api/v1/organization/employee-types returns employee types list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-types`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of employee types');
    });

    let createdTypeId = '';
    await step('EmployeeTypes', 'POST /api/v1/organization/employee-types creates a new employee type', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-types`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'E2E Test Employee Type', remark: 'Created by E2E test', status: 'active', sort_order: 99 }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !json.data?.id) throw new Error('Failed to create employee type');
      createdTypeId = json.data.id;
    });

    await step('EmployeeTypes', 'PATCH /api/v1/organization/employee-types/:id updates an employee type', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-types/${createdTypeId}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ name: 'E2E Test Employee Type Updated', status: 'disabled' }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || json.data.name !== 'E2E Test Employee Type Updated') {
        throw new Error('Employee type update not reflected');
      }
    });

    await step('EmployeeTypes', 'DELETE /api/v1/organization/employee-types/:id soft-deletes the employee type', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-types/${createdTypeId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success) throw new Error('Failed to soft delete employee type');
    });

    // Employee Levels
    await step('EmployeeLevels', 'GET /api/v1/reference/employee-levels returns employee levels list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/employee-levels`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of employee levels');
      if (json.data.length === 0) throw new Error('Employee levels table is empty');
    });

    await step('EmployeeLevels', 'GET /api/v1/organization/employee-levels returns employee levels list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-levels`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of employee levels');
    });

    let createdLevelId = '';
    await step('EmployeeLevels', 'POST /api/v1/organization/employee-levels creates a new employee level', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-levels`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'E2E Test Level', remark: 'Created by E2E test', status: 'active', sort_order: 99 }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !json.data?.id) throw new Error('Failed to create employee level');
      createdLevelId = json.data.id;
    });

    await step('EmployeeLevels', 'PATCH /api/v1/organization/employee-levels/:id updates an employee level', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-levels/${createdLevelId}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ name: 'E2E Test Level Updated', status: 'disabled' }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || json.data.name !== 'E2E Test Level Updated') {
        throw new Error('Employee level update not reflected');
      }
    });

    await step('EmployeeLevels', 'DELETE /api/v1/organization/employee-levels/:id soft-deletes the employee level', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-levels/${createdLevelId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success) throw new Error('Failed to soft delete employee level');
    });

    // Contract Types
    await step('ContractTypes', 'GET /api/v1/reference/contract-types returns contract types list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/contract-types`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of contract types');
      if (json.data.length === 0) throw new Error('Contract types table is empty');
    });

    await step('ContractTypes', 'GET /api/v1/organization/contract-types returns contract types list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/contract-types`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of contract types');
    });

    // -------------------------------------------------------------------------
    // 10. Workforce & Organizational Structure
    // -------------------------------------------------------------------------
    console.log('\n▶ [11/13] Checking Workforce & Organizational Structure...');
    await step('Workforce', 'GET /api/v1/employees/directory returns employee list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/employees/directory`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of employees');
    });

    await step('Organization', 'GET /api/v1/reference/branches returns branches list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/branches`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of branches');
    });

    await step('Organization', 'GET /api/v1/reference/departments returns departments list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/departments`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of departments');
    });

    await step('Organization', 'GET /api/v1/reference/divisions returns divisions list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/divisions`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of divisions');
    });

    await step('Organization', 'GET /api/v1/reference/positions returns positions list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/positions`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of positions');
    });

    // -------------------------------------------------------------------------
    // 11. Time, Leaves & Holidays
    // -------------------------------------------------------------------------
    console.log('\n▶ [12/13] Checking Time, Leaves & Holidays...');
    await step('Leaves', 'GET /api/v1/reference/leave-types returns leave types', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/leave-types`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of leave types');
    });

    await step('Attendance', 'GET /api/v1/reference/shifts returns shifts list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/reference/shifts`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of shifts');
    });

    await step('Holidays', 'GET /api/v1/holidays returns holidays list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/holidays`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of holidays');
    });

    // -------------------------------------------------------------------------
    // 12. Lifecycle: Onboarding & Offboarding
    // -------------------------------------------------------------------------
    console.log('\n▶ [13/13] Checking Onboarding & Offboarding Lifecycle...');
    await step('Onboarding', 'GET /api/v1/onboarding/requests returns onboarding requests', async () => {
      const res = await fetch(`${baseUrl}/api/v1/onboarding/requests`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of onboarding requests');
    });

    await step('Offboarding', 'GET /api/v1/offboarding/requests returns offboarding requests', async () => {
      const res = await fetch(`${baseUrl}/api/v1/offboarding/requests`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of offboarding requests');
    });

  } finally {
    if (createdMissionId) {
      await prisma.system_settings.deleteMany({ where: { key: `mission_comments:${createdMissionId}` } }).catch(() => {});
      await prisma.missions.updateMany({ where: { id: createdMissionId, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: 'E2E cleanup' } }).catch(() => {});
    }
    // Clean up test session
    if (cleanSessionId) {
      await prisma.user_sessions.deleteMany({ where: { id: cleanSessionId } }).catch(() => {});
    }
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await prisma.$disconnect().catch(() => {});
  }

  // -------------------------------------------------------------------------
  // Summary Report
  // -------------------------------------------------------------------------
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;

  console.log('\n======================================================');
  console.log(`   E2E SUMMARY: ${passed}/${total} PASSED ${failed > 0 ? `(${failed} FAILED)` : '🎉 ALL PASSED'}`);
  console.log('======================================================\n');

  if (failed > 0) {
    console.error('Failed tests:');
    for (const r of results.filter((r) => !r.passed)) {
      console.error(`- [${r.module}] ${r.name}: ${r.error}`);
    }
    process.exit(1);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal E2E runner error:', err);
  process.exit(1);
});
