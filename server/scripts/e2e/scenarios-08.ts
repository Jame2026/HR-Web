import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import type { E2EContext } from './context.js';

export async function runScenarios08(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;


    await step('EmployeeTypes', 'PATCH /api/v1/organization/employee-types/:id updates an employee type', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-types/${context.createdTypeId}`, {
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
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-types/${context.createdTypeId}`, {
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
    context.createdLevelId = '';
    await step('EmployeeLevels', 'POST /api/v1/organization/employee-levels creates a new employee level', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-levels`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'E2E Test Level', remark: 'Created by E2E test', status: 'active', sort_order: 99 }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} - ${(await res.text()).slice(0, 100)}`);
      const json = (await res.json()) as any;
      if (!json.success || !json.data?.id) throw new Error('Failed to create employee level');
      context.createdLevelId = json.data.id;
    });

    await step('EmployeeLevels', 'PATCH /api/v1/organization/employee-levels/:id updates an employee level', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-levels/${context.createdLevelId}`, {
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
      const res = await fetch(`${baseUrl}/api/v1/organization/employee-levels/${context.createdLevelId}`, {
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
}
