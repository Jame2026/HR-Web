import { expect, jest, test } from '@jest/globals';
import express from 'express';
import request from 'supertest';

jest.unstable_mockModule('../../../config/env.js', () => ({ env: { CORS_ORIGIN: '', FRONTEND_URL: '' } }));
const { corsSecurity } = await import('../../../middleware/security/cors.middleware.js');
const app = express();
app.use(corsSecurity);
app.get('/', (_req, res) => res.sendStatus(204));
app.use((_error, _req, res, _next) => res.sendStatus(403));

test.each([
  ['https://preview.opssolution.tech', 204, true],
  ['http://preview.opssolution.tech', 403, false],
  ['https://preview.opssolution.tech.attacker.example', 403, false],
  ['http://13.229.227.173', 403, false],
  ['http://13.229.227.173:3002', 403, false],
  ['http://localhost:5173', 204, true],
])('CORS applies the origin policy to %s', async (origin, status, allowed) => {
  const response = await request(app).get('/').set('Origin', origin).expect(status);
  expect(response.headers['access-control-allow-origin']).toBe(allowed ? origin : undefined);
});
