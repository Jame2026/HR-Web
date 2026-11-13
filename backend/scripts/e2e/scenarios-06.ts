import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import { randomSuffix } from './context.js';
import type { E2EContext } from './context.js';

export async function runScenarios06(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;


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
      context.createdMissionId = json.data.id;
      context.createdMissionBranchId = anyEmployee.branch_id;
    });

    await step('Missions', 'GET /api/v1/missions filters and returns the persisted mission', async () => {
      const owner = await prisma.missions.findUnique({ where: { id: context.createdMissionId }, select: { employee_id: true } });
      if (!owner) throw new Error('Created mission was not persisted');
      const res = await fetch(`${baseUrl}/api/v1/missions?employeeId=${owner.employee_id}`, { headers: authHeaders });
      if (!res.ok) throw new Error(`Mission list returned HTTP ${res.status}`);
      const json = await res.json() as any;
      if (!json.success || !json.data?.some((mission: any) => mission.id === context.createdMissionId)) {
        throw new Error('Mission list did not return the created record');
      }
    });

    await step('Missions', 'PATCH /api/v1/missions/:id updates the mission in Prisma', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions/${context.createdMissionId}`, {
        method: 'PATCH', headers: authHeaders,
        body: JSON.stringify({ title: 'E2E Updated Mission', status: 'in_progress' }),
      });
      if (!res.ok) throw new Error(`Mission update returned HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
      const persisted = await prisma.missions.findUnique({ where: { id: context.createdMissionId }, select: { title: true, status: true } });
      if (persisted?.title !== 'E2E Updated Mission' || persisted.status !== 'in_progress') {
        throw new Error('Mission update did not persist title and status');
      }
    });

    await step('Missions', 'PATCH /api/v1/missions/:id rejects team members from another branch', async () => {
      const employees = await prisma.employees.findMany({ where: { deleted_at: null }, select: { id: true, branch_id: true } });
      const foreignEmployee = employees.find((employee) => employee.branch_id !== context.createdMissionBranchId);
      if (!foreignEmployee) throw new Error('No employee from another branch is available for the mission isolation check');
      const res = await fetch(`${baseUrl}/api/v1/missions/${context.createdMissionId}`, {
        method: 'PATCH', headers: authHeaders, body: JSON.stringify({ team_employee_ids: [foreignEmployee.id] }),
      });
      if (res.status !== 403) throw new Error(`Cross-branch mission team update should return 403; got ${res.status}`);
      const persisted = await prisma.missions.findUnique({ where: { id: context.createdMissionId }, select: { team_employee_ids: true } });
      if (Array.isArray(persisted?.team_employee_ids) && persisted.team_employee_ids.includes(foreignEmployee.id)) {
        throw new Error('Rejected cross-branch update added a foreign employee to the mission team');
      }
    });

    await step('Missions', 'mission comments validate input and persist through Prisma', async () => {
      const invalid = await fetch(`${baseUrl}/api/v1/missions/${context.createdMissionId}/comments`, {
        method: 'POST', headers: authHeaders, body: JSON.stringify({ content: '   ' }),
      });
      if (invalid.status !== 400) throw new Error(`Blank mission comment should return 400; got ${invalid.status}`);

      const contents = [`E2E comment A ${Date.now()}`, `E2E comment B ${Date.now()}`];
      const added = await Promise.all(contents.map((content) => fetch(`${baseUrl}/api/v1/missions/${context.createdMissionId}/comments`, {
        method: 'POST', headers: authHeaders, body: JSON.stringify({ content }),
      })));
      for (const response of added) {
        if (!response.ok) throw new Error(`Adding mission comment returned HTTP ${response.status}: ${(await response.text()).slice(0, 180)}`);
      }
      const comments = await prisma.system_settings.findUnique({
        where: { key: `mission_comments:${context.createdMissionId}` }, select: { value: true },
      });
      const saved = comments?.value ? JSON.parse(comments.value) : [];
      if (!Array.isArray(saved) || !contents.every((content) => saved.some((comment: any) => comment.content === content))) {
        throw new Error('Concurrent mission comments were lost or were not persisted in Prisma');
      }
      const listed = await fetch(`${baseUrl}/api/v1/missions/${context.createdMissionId}/comments`, { headers: authHeaders });
      const listedJson = await listed.json() as any;
      if (!listed.ok || !contents.every((content) => listedJson.data?.some((comment: any) => comment.content === content))) {
        throw new Error('Mission comments GET did not return both concurrent persisted comments');
      }
    });

    await step('Missions', 'DELETE /api/v1/missions/:id deletes the mission', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions/${context.createdMissionId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success) throw new Error('Failed to delete mission');
      const deleted = await prisma.missions.findUnique({ where: { id: context.createdMissionId }, select: { deleted_at: true } });
      if (!deleted?.deleted_at) throw new Error('Mission delete did not soft-delete the database row');
    });

    await step('WorkingOutside', 'GET /api/v1/working-outside returns outside work records', async () => {
      const res = await fetch(`${baseUrl}/api/v1/working-outside`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of outside work records');
    });

    await step('WorkingOutside', 'outside-work create/list/check-in/check-out/delete persists and prevents duplicate transitions', async () => {
      const suffix = `${Date.now()}_${randomSuffix()}`;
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
}
