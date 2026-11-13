import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import { randomSuffix } from './context.js';
import type { E2EContext } from './context.js';

export async function runScenarios05(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;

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
      const suffix = `${Date.now()}_${randomSuffix()}`;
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
}
