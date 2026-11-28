import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const clients = [];
class MockS3Client {
  constructor(config) { this.config = config; this.send = jest.fn(async command => ({ command })); clients.push(this); }
}
class MockCommand { constructor(input) { this.input = input; } }
const signedUrls = jest.fn(async (_client, command, options) => `https://objects.example.invalid/${command.input.Key}?expires=${options.expiresIn}`);
const env = {
  S3_REGION: 'test-region', S3_ENDPOINT: 'http://internal-objects.invalid', S3_PUBLIC_ENDPOINT: 'https://public-objects.invalid',
  S3_PUBLIC_URL: 'https://cdn.example.invalid', S3_BUCKET: 'test-bucket', S3_ACCESS_KEY_ID: 'test-access',
  S3_SECRET_ACCESS_KEY: 'test-secret', S3_UPLOAD_URL_TTL_SECONDS: 300, S3_DOWNLOAD_URL_TTL_SECONDS: 600,
};

jest.unstable_mockModule('@aws-sdk/client-s3', () => ({
  S3Client: MockS3Client,
  PutObjectCommand: MockCommand,
  DeleteObjectCommand: MockCommand,
  GetObjectCommand: MockCommand,
  HeadObjectCommand: MockCommand,
}));
jest.unstable_mockModule('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: signedUrls }));
jest.unstable_mockModule('../../../config/env.js', () => ({ env }));
const { StorageService } = await import('../../../shared/storage/storage.service.js');

describe('shared storage adapter', () => {
  beforeEach(() => { clients.length = 0; signedUrls.mockClear(); });

  test('signs a non-overwriting upload with the configured content type, key, and TTL', async () => {
    const service = new StorageService();
    const result = await service.createUploadUrl('documents/policy.pdf', 'application/pdf');
    expect(result).toEqual({
      uploadUrl: 'https://objects.example.invalid/documents/policy.pdf?expires=300',
      publicUrl: 'https://cdn.example.invalid/documents/policy.pdf',
      key: 'documents/policy.pdf',
    });
    expect(signedUrls).toHaveBeenCalledWith(expect.objectContaining({ config: expect.objectContaining({ endpoint: env.S3_PUBLIC_ENDPOINT }) }),
      expect.objectContaining({ input: expect.objectContaining({ Bucket: env.S3_BUCKET, Key: 'documents/policy.pdf', ContentType: 'application/pdf', IfNoneMatch: '*' }) }),
      { expiresIn: 300 });
  });

  test('signs a download for the same object key and configured TTL', async () => {
    const service = new StorageService();
    const result = await service.createDownloadUrl('employees/123/resumes/cv.pdf');
    expect(result).toEqual({ downloadUrl: 'https://objects.example.invalid/employees/123/resumes/cv.pdf?expires=600', key: 'employees/123/resumes/cv.pdf' });
    expect(signedUrls).toHaveBeenCalledWith(expect.any(MockS3Client),
      expect.objectContaining({ input: expect.objectContaining({ Bucket: env.S3_BUCKET, Key: 'employees/123/resumes/cv.pdf' }) }),
      { expiresIn: 600 });
  });

  test('requires the avatar owner metadata header on signed uploads', async () => {
    const service = new StorageService();
    const key = 'public/avatars/staff--00185/photo.jpg';
    const result = await service.createUploadUrl(key, 'image/jpeg', { 'avatar-owner': 'account-id' });
    expect(result.headers).toEqual({ 'x-amz-meta-avatar-owner': 'account-id' });
    expect(signedUrls).toHaveBeenCalledWith(expect.any(MockS3Client),
      expect.objectContaining({ input: expect.objectContaining({ Metadata: { 'avatar-owner': 'account-id' } }) }),
      { expiresIn: 300, unhoistableHeaders: new Set(['x-amz-meta-avatar-owner']) });
  });

  test('deletes the selected key using the internal endpoint client', async () => {
    const service = new StorageService();
    await service.deleteObject('documents/obsolete.pdf');
    expect(clients).toHaveLength(1);
    expect(clients[0].config.endpoint).toBe(env.S3_ENDPOINT);
    expect(clients[0].send).toHaveBeenCalledWith(expect.objectContaining({ input: { Bucket: env.S3_BUCKET, Key: 'documents/obsolete.pdf' } }));
  });

  test('returns the existing not-configured error when storage credentials are missing', async () => {
    const service = new StorageService();
    env.S3_BUCKET = '';
    await expect(service.createDownloadUrl('documents/file.pdf')).rejects.toMatchObject({ statusCode: 501 });
    env.S3_BUCKET = 'test-bucket';
  });
});

test('resolves existing avatar URLs from the configured bucket and rejects unrelated URLs', () => {
  const service = new StorageService();
  expect(service.keyFromPublicUrl('https://cdn.example.invalid/avatars/avatars/account/photo.jpg'))
    .toBe('avatars/avatars/account/photo.jpg');
  expect(service.keyFromPublicUrl('https://outside.example.invalid/avatars/avatars/account/photo.jpg')).toBeNull();
});
