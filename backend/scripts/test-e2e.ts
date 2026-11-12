import { runScenarios01 } from './e2e/scenarios-01.js';
import { runScenarios02 } from './e2e/scenarios-02.js';
import { runScenarios03 } from './e2e/scenarios-03.js';
import { runScenarios04 } from './e2e/scenarios-04.js';
import { runScenarios05 } from './e2e/scenarios-05.js';
import { runScenarios06 } from './e2e/scenarios-06.js';
import { runScenarios07 } from './e2e/scenarios-07.js';
import { runScenarios08 } from './e2e/scenarios-08.js';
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
import { tokenService } from '../modules/auth/services/token.service.js';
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
    const context = {
      step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken,
      get createdMissionId() { return createdMissionId; },
      set createdMissionId(value: string) { createdMissionId = value; },
      get createdMissionBranchId() { return createdMissionBranchId; },
      set createdMissionBranchId(value: string | null) { createdMissionBranchId = value; },
      createdTypeId: '', createdLevelId: '',
    };
    await runScenarios01(context);
    await runScenarios02(context);
    await runScenarios03(context);
    await runScenarios04(context);
    await runScenarios05(context);
    await runScenarios06(context);
    await runScenarios07(context);
    await runScenarios08(context);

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
