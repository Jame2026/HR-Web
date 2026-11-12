import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

jest.unstable_mockModule('dotenv', () => ({ default: { config: jest.fn() } }));
const originalEnvironment = process.env;
beforeEach(() => {
  jest.resetModules();
  process.env = { ...originalEnvironment, DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:1/config_test' };
  for (const key of Object.keys(process.env)) if (key.startsWith('S3_') || key.startsWith('AWS_')) delete process.env[key];
});
afterEach(() => { process.env = originalEnvironment; });

test('legacy AWS settings configure the object store and a durable public URL', async () => {
  Object.assign(process.env, { AWS_S3_BUCKET: 'legacy-bucket', AWS_S3_REGION: 'ap-southeast-1', AWS_ACCESS_KEY_ID: 'legacy-key', AWS_SECRET_ACCESS_KEY: 'legacy-secret' });
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({
    S3_BUCKET: 'legacy-bucket', S3_REGION: 'ap-southeast-1', S3_ACCESS_KEY_ID: 'legacy-key', S3_SECRET_ACCESS_KEY: 'legacy-secret',
    S3_PUBLIC_URL: 'https://legacy-bucket.s3.ap-southeast-1.amazonaws.com',
  });
});

test('explicit S3 settings retain precedence and custom endpoints', async () => {
  Object.assign(process.env, {
    AWS_S3_BUCKET: 'legacy-bucket', AWS_S3_REGION: 'us-east-1', AWS_ACCESS_KEY_ID: 'legacy-key', AWS_SECRET_ACCESS_KEY: 'legacy-secret',
    S3_BUCKET: 'explicit-bucket', S3_REGION: 'local', S3_ACCESS_KEY_ID: 'explicit-key', S3_SECRET_ACCESS_KEY: 'explicit-secret',
    S3_ENDPOINT: 'http://internal-objects.invalid', S3_PUBLIC_ENDPOINT: 'https://public-objects.invalid', S3_PUBLIC_URL: 'https://cdn.example.invalid/',
  });
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({
    S3_BUCKET: 'explicit-bucket', S3_REGION: 'local', S3_ACCESS_KEY_ID: 'explicit-key', S3_SECRET_ACCESS_KEY: 'explicit-secret',
    S3_ENDPOINT: 'http://internal-objects.invalid', S3_PUBLIC_ENDPOINT: 'https://public-objects.invalid', S3_PUBLIC_URL: 'https://cdn.example.invalid',
  });
});

test('absent storage credentials keep storage disabled', async () => {
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({ S3_BUCKET: '', S3_ACCESS_KEY_ID: '', S3_SECRET_ACCESS_KEY: '', S3_PUBLIC_URL: '' });
});
