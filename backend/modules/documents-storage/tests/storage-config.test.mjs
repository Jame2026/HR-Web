import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

jest.unstable_mockModule('dotenv', () => ({ default: { config: jest.fn() } }));
const originalEnvironment = process.env;
beforeEach(() => {
  jest.resetModules();
  process.env = { ...originalEnvironment, DATABASE_URL: 'postgresql://127.0.0.1:1/config_test' };
  for (const key of Object.keys(process.env)) if (key.startsWith('S3_') || key.startsWith('AWS_') || key.startsWith('MINIO_')) delete process.env[key];
});
afterEach(() => { process.env = originalEnvironment; });

test('legacy AWS settings configure the object store and a durable public URL', async () => {
  Object.assign(process.env, { AWS_S3_BUCKET: 'legacy-bucket', AWS_S3_REGION: 'ap-southeast-1', AWS_ACCESS_KEY_ID: 'legacy-key', AWS_SECRET_ACCESS_KEY: 'legacy-secret' });
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({
    S3_BUCKET: 'legacy-bucket', S3_REGION: 'ap-southeast-1', S3_ACCESS_KEY_ID: 'legacy-key', S3_SECRET_ACCESS_KEY: 'legacy-secret',
    S3_PUBLIC_URL: 'https://legacy-bucket.s3.ap-southeast-1.amazonaws.com',
    S3_AVATAR_PREFIX: '', S3_ASSET_PHOTO_PREFIX: '', S3_PRIVATE_PREFIX: '',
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

test('MinIO uses the configured host, port, bucket, and its own credentials', async () => {
  Object.assign(process.env, {
    MINIO_ENDPOINT: 'minio.example.invalid',
    MINIO_PORT: '9000',
    MINIO_USE_SSL: 'false',
    MINIO_BUCKET: 'uploads',
    MINIO_ACCESS_KEY: 'minio-key',
    MINIO_SECRET_KEY: 'minio-secret',
    AWS_S3_BUCKET: 'legacy-bucket',
    AWS_ACCESS_KEY_ID: 'legacy-key',
    AWS_SECRET_ACCESS_KEY: 'legacy-secret',
  });
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({
    S3_ENDPOINT: 'http://minio.example.invalid:9000',
    S3_PUBLIC_ENDPOINT: 'http://minio.example.invalid:9000',
    S3_PUBLIC_URL: 'http://minio.example.invalid:9000/uploads',
    S3_BUCKET: 'uploads',
    S3_ACCESS_KEY_ID: 'minio-key',
    S3_SECRET_ACCESS_KEY: 'minio-secret',
  });
});

test('MinIO keeps photos under public/ and every other upload under private/', async () => {
  Object.assign(process.env, {
    MINIO_ENDPOINT: 'minio.example.invalid',
    MINIO_BUCKET: 'uploads',
    MINIO_ACCESS_KEY: 'minio-key',
    MINIO_SECRET_KEY: 'minio-secret',
  });
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({
    S3_AVATAR_PREFIX: 'public/avatars/',
    S3_ASSET_PHOTO_PREFIX: 'public/it-assets/',
    S3_PRIVATE_PREFIX: 'private/',
  });
});

test('MinIO root prefixes can be renamed', async () => {
  Object.assign(process.env, {
    MINIO_ENDPOINT: 'minio.example.invalid',
    MINIO_BUCKET: 'uploads',
    MINIO_ACCESS_KEY: 'minio-key',
    MINIO_SECRET_KEY: 'minio-secret',
    MINIO_PUBLIC_PREFIX: 'cdn',
    MINIO_PRIVATE_PREFIX: 'vault',
  });
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({
    S3_AVATAR_PREFIX: 'cdn/avatars/',
    S3_ASSET_PHOTO_PREFIX: 'cdn/it-assets/',
    S3_PRIVATE_PREFIX: 'vault/',
  });
});

test('MinIO can use a separate browser endpoint without mixing AWS credentials', async () => {
  Object.assign(process.env, {
    MINIO_ENDPOINT: 'http://minio.example.invalid:9000/',
    MINIO_PUBLIC_ENDPOINT: 'https://uploads.example.invalid/',
    MINIO_BUCKET: 'uploads',
    AWS_ACCESS_KEY_ID: 'legacy-key',
  });
  const { env } = await import('../../../config/env.js');
  expect(env).toMatchObject({
    S3_ENDPOINT: 'http://minio.example.invalid:9000',
    S3_PUBLIC_ENDPOINT: 'https://uploads.example.invalid',
    S3_PUBLIC_URL: 'https://uploads.example.invalid/uploads',
    S3_ACCESS_KEY_ID: '',
  });
});
