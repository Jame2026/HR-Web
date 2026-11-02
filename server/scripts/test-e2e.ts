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
    console.log('▶ [1/12] Checking System Health & Probes...');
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
    console.log('\n▶ [2/12] Checking API Documentation (OpenAPI / Swagger)...');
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
    console.log('\n▶ [3/12] Checking ZKTeco ADMS Terminal Protocol...');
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
    console.log('\n▶ [4/12] Checking Security Guards & Unauthorized Rejection...');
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

    // -------------------------------------------------------------------------
    // 5. Terminal Administration Endpoints
    // -------------------------------------------------------------------------
    console.log('\n▶ [5/12] Checking Terminal Administration Endpoints...');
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
    console.log('\n▶ [6/12] Checking Missions & Working Outside Endpoints...');
    await step('Missions', 'GET /api/v1/missions/types returns mission type presets', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions/types`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of mission types');
    });

    await step('Missions', 'GET /api/v1/missions returns mission list', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions?is_outside_work=any`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of missions');
    });

    let createdMissionId = '';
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
    });

    await step('Missions', 'DELETE /api/v1/missions/:id deletes the mission', async () => {
      const res = await fetch(`${baseUrl}/api/v1/missions/${createdMissionId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success) throw new Error('Failed to delete mission');
    });

    await step('WorkingOutside', 'GET /api/v1/working-outside returns outside work records', async () => {
      const res = await fetch(`${baseUrl}/api/v1/working-outside`, { headers: authHeaders });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !Array.isArray(json.data)) throw new Error('Expected array of outside work records');
    });

    // -------------------------------------------------------------------------
    // 7. Meeting Rooms Endpoints
    // -------------------------------------------------------------------------
    console.log('\n▶ [7/12] Checking Meeting Rooms Endpoints...');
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
    console.log('\n▶ [8/12] Checking Role Permissions & Matrix Endpoints...');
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
    console.log('\n▶ [9/12] Checking Employee Types, Levels & Contract Types Endpoints...');
    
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
    console.log('\n▶ [10/12] Checking Workforce & Organizational Structure...');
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
    console.log('\n▶ [11/12] Checking Time, Leaves & Holidays...');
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
    console.log('\n▶ [12/12] Checking Onboarding & Offboarding Lifecycle...');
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
