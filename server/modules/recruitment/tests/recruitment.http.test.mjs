import { expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/recruitment_http_test');
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: {} }));
const app = await createTestApp();

test.each(['/api/recruitment', '/api/v1/recruitment'])('%s preserves recruitment routes and authentication order', async prefix => {
  for (const endpoint of [
    '/candidates', '/jobs', '/hiring-requests', '/offers', '/contracts', '/hire-data', '/jd-templates',
  ]) {
    const response = await request(app).get(`${prefix}${endpoint}`);
    expect(response.status).toBe(401);
    expect(response.body).toEqual(expect.objectContaining({ success: false }));
  }
});
