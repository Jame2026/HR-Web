import { expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/missions_tasks_http_test');
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: {} }));
const app = await createTestApp();

test.each(['/api', '/api/v1'])('%s preserves authenticated mission routes', async prefix => {
  for (const endpoint of ['/missions/types', '/missions/creation-context', '/missions']) {
    const response = await request(app).get(`${prefix}${endpoint}`);
    expect(response.status).toBe(401);
    expect(response.body).toEqual(expect.objectContaining({ success: false }));
  }
});
