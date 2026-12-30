import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/http-error.js';
import { assertUploadRootKey, storageDownloadParams } from '../../utils/storage-key.js';

export interface UploadUrlResult {
  uploadUrl: string;
  publicUrl: string;
  key: string;
  headers?: Record<string, string>;
}

function buildClient(endpoint: string): S3Client {
  return new S3Client({
    region: env.S3_REGION,
    endpoint: endpoint || undefined,
    forcePathStyle: Boolean(endpoint),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
}

export class StorageService {
  private internalClient: S3Client | null = null;
  private signingClients = new Map<string, S3Client>();

  isConfigured(): boolean {
    return Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new AppError('Object storage is not configured on the server', 501);
    }
  }

  private get internal(): S3Client {
    if (!this.internalClient) {
      this.internalClient = buildClient(env.S3_ENDPOINT);
    }
    return this.internalClient;
  }

  private getSigningClient(endpointOverride?: string): S3Client {
    const endpoint = endpointOverride || env.S3_PUBLIC_ENDPOINT;
    let client = this.signingClients.get(endpoint);
    if (!client) {
      client = buildClient(endpoint);
      this.signingClients.set(endpoint, client);
    }
    return client;
  }

  getPublicUrl(key: string, endpointOverride?: string): string {
    if (endpointOverride && env.S3_BUCKET) {
      return `${endpointOverride.replace(/\/+$/, '')}/${env.S3_BUCKET}/${key}`;
    }
    return env.S3_PUBLIC_URL ? `${env.S3_PUBLIC_URL}/${key}` : '';
  }

  keyFromPublicUrl(value: string, endpointOverride?: string): string | null {
    const candidates = [env.S3_PUBLIC_URL];
    if (endpointOverride && env.S3_BUCKET) {
      candidates.push(`${endpointOverride.replace(/\/+$/, '')}/${env.S3_BUCKET}`);
    }
    try {
      const url = new URL(value);
      for (const candidate of candidates) {
        if (!candidate) continue;
        const base = new URL(candidate.replace(/\/+$/, '') + '/');
        if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) {
          return decodeURIComponent(url.pathname.slice(base.pathname.length)) || null;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async createUploadUrl(
    key: string,
    contentType: string,
    metadata?: Record<string, string>,
    endpointOverride?: string,
  ): Promise<UploadUrlResult> {
    this.assertConfigured();
    assertUploadRootKey(key);
    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ContentType: contentType || 'application/octet-stream',
      Metadata: metadata,
    });
    const headers = metadata && Object.fromEntries(
      Object.entries(metadata).map(([name, value]) => [`x-amz-meta-${name}`, value]),
    );
    const uploadUrl = await getSignedUrl(this.getSigningClient(endpointOverride), command, {
      expiresIn: env.S3_UPLOAD_URL_TTL_SECONDS,
      ...(headers && { unhoistableHeaders: new Set(Object.keys(headers)) }),
    });
    return { uploadUrl, publicUrl: this.getPublicUrl(key, endpointOverride), key, ...(headers && { headers }) };
  }

  /** Server-side upload of bytes the API has already validated. */
  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    this.assertConfigured();
    assertUploadRootKey(key);
    await this.internal.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
  }

  async objectExists(key: string): Promise<boolean> {
    this.assertConfigured();
    try {
      await this.internal.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      return true;
    } catch (error) {
      if (error instanceof Error && (error.name === 'NotFound' || error.name === 'NoSuchKey')) return false;
      throw error;
    }
  }

  async getObjectMetadata(key: string): Promise<Record<string, string> | undefined> {
    return (await this.getObjectInfo(key))?.metadata;
  }

  async getObjectInfo(key: string) {
    this.assertConfigured();
    try {
      const result = await this.internal.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      return { metadata: result.Metadata, size: result.ContentLength };
    } catch (error) {
      if (error instanceof Error && (error.name === 'NotFound' || error.name === 'NoSuchKey')) return undefined;
      throw error;
    }
  }

  async createDownloadUrl(key: string, endpointOverride?: string): Promise<{ downloadUrl: string; key: string }> {
    this.assertConfigured();
    const command = new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key, ...storageDownloadParams(key) });
    const downloadUrl = await getSignedUrl(this.getSigningClient(endpointOverride), command, {
      expiresIn: env.S3_DOWNLOAD_URL_TTL_SECONDS,
    });
    return { downloadUrl, key };
  }

  async deleteObject(key: string): Promise<void> {
    this.assertConfigured();
    await this.internal.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  }
}

export const storageService = new StorageService();
