import { expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/payroll_finance_http_test');
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: {} }));
const app = await createTestApp();

test.each(['/api', '/api/v1'])('%s retains authenticated payroll and finance route families', async prefix => {
  for (const endpoint of [
    '/payroll/records', '/payroll/branch-policies', '/payroll/runs', '/payroll/approvals',
    '/finance/expenses', '/finance/branch-policies', '/benefits/plans', '/benefits/enrollments', '/work-logs',
  ]) {
    const response = await request(app).get(`${prefix}${endpoint}`);
    expect(response.status).toBe(401);
    expect(response.body).toEqual(expect.objectContaining({ success: false }));
  }
});
