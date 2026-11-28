import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/http-error.js';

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
  private signingClient: S3Client | null = null;

  isConfigured(): boolean {
    return Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new AppError('Object storage is not configured on the server', 501);
    }
  }

  /** Client for server-side operations (delete/head) over the internal endpoint. */
  private get internal(): S3Client {
    if (!this.internalClient) {
      this.internalClient = buildClient(env.S3_ENDPOINT);
    }
    return this.internalClient;
  }

  /** Client used only for presigning; its endpoint must be reachable by browsers. */
  private get signing(): S3Client {
    if (!this.signingClient) {
      this.signingClient = buildClient(env.S3_PUBLIC_ENDPOINT);
    }
    return this.signingClient;
  }

  getPublicUrl(key: string): string {
    return env.S3_PUBLIC_URL ? `${env.S3_PUBLIC_URL}/${key}` : '';
  }

  keyFromPublicUrl(value: string): string | null {
    if (!env.S3_PUBLIC_URL) return null;
    try {
      const base = new URL(env.S3_PUBLIC_URL + '/');
      const url = new URL(value);
      if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null;
      return decodeURIComponent(url.pathname.slice(base.pathname.length)) || null;
    } catch {
      return null;
    }
  }

  async createUploadUrl(key: string, contentType: string, metadata?: Record<string, string>): Promise<UploadUrlResult> {
    this.assertConfigured();
    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ContentType: contentType || 'application/octet-stream',
      IfNoneMatch: '*',
      Metadata: metadata,
    });
    const headers = metadata && Object.fromEntries(
      Object.entries(metadata).map(([name, value]) => [`x-amz-meta-${name}`, value]),
    );
    const uploadUrl = await getSignedUrl(this.signing, command, {
      expiresIn: env.S3_UPLOAD_URL_TTL_SECONDS,
      ...(headers && { unhoistableHeaders: new Set(Object.keys(headers)) }),
    });
    return { uploadUrl, publicUrl: this.getPublicUrl(key), key, ...(headers && { headers }) };
  }

  async getObjectMetadata(key: string): Promise<Record<string, string> | undefined> {
    this.assertConfigured();
    try {
      const result = await this.internal.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      return result.Metadata;
    } catch (error) {
      if (error instanceof Error && (error.name === 'NotFound' || error.name === 'NoSuchKey')) return undefined;
      throw error;
    }
  }

  async createDownloadUrl(key: string): Promise<{ downloadUrl: string; key: string }> {
    this.assertConfigured();
    const command = new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key });
    const downloadUrl = await getSignedUrl(this.signing, command, {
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
