import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import type { E2EContext } from './context.js';

export async function runScenarios07(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;


    await step('WorkingOutside', 'non-admin users cannot submit outside-work requests for another employee', async () => {
      const nonAdmin = await prisma.user_role_assignments.findFirst({
        where: { deleted_at: null, user_id: { not: null }, app_roles: { is_admin: false } },
        select: { user_id: true, email: true, app_roles: { select: { branch_id: true, allowed_modules: true } } },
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

        const otherBranch = nonAdmin.app_roles?.branch_id
          ? await prisma.branches.findFirst({ where: { deleted_at: null, id: { not: nonAdmin.app_roles.branch_id } }, select: { id: true } })
          : null;
        if (otherBranch) {
          const employeeCode = `E2E${Date.now()}`;
          const foreignEmployee = await prisma.employees.create({
            data: { first_name: 'E2E', last_name: 'Denied Check-In', employee_code: employeeCode, branch_id: otherBranch.id },
            select: { id: true },
          });
          try {
            const deniedCheckIn = await fetch(`${baseUrl}/api/v1/working-outside/check-in`, {
              method: 'POST',
              headers: { ...authHeaders, Authorization: `Bearer ${session.accessToken}` },
              body: JSON.stringify({ employee_code: employeeCode, latitude: 11.5564, longitude: 104.9282 }),
            });
            if (deniedCheckIn.status !== 403) throw new Error(`Cross-branch check-in should return 403; got ${deniedCheckIn.status}`);
            const unexpectedRows = await prisma.working_outside.count({ where: { employee_id: foreignEmployee.id } });
            if (unexpectedRows) throw new Error('Denied cross-branch check-in unexpectedly created an outside-work row');
          } finally {
            await prisma.working_outside.deleteMany({ where: { employee_id: foreignEmployee.id } });
            await prisma.employees.deleteMany({ where: { id: foreignEmployee.id } });
          }
        }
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
    context.createdTypeId = '';
    await step('EmployeeTypes', 'POST /api/v1/organization/employee-types creates a new employee type', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-types`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'E2E Test Employee Type', remark: 'Created by E2E test', status: 'active', sort_order: 99 }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !json.data?.id) throw new Error('Failed to create employee type');
      context.createdTypeId = json.data.id;
    });
}
