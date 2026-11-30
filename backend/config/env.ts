import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// Runtime-provided variables take precedence, followed by the service and workspace .env files.
const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: [resolve(serverRoot, '.env'), resolve(serverRoot, '..', '.env')] });

// Explicit environment configuration works in containers and detached checkouts.
// Never infer database credentials from the current Git branch.
function required(name: string, value = process.env[name]): string {
  if (!value?.trim()) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function withoutTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') end--;
  return value.slice(0, end);
}

function databaseUrlFromParts(): string | undefined {
  const host = process.env.DB_HOST?.trim();
  if (!host) return undefined;

  const port = Number(process.env.DB_PORT || 5432);
  const user = encodeURIComponent(process.env.DB_USER || 'postgres');
  const password = encodeURIComponent(process.env.DB_PASSWORD || '');
  const database = encodeURIComponent(process.env.DB_NAME || 'postgres');
  const sslMode = process.env.DB_SSL_MODE?.trim();
  const query = sslMode ? `?sslmode=${encodeURIComponent(sslMode)}` : '';

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port');
  }

  return `postgresql://${user}:${password}@${host}:${port}/${database}${query}`;
}

const databaseUrl = required('DATABASE_URL', databaseUrlFromParts() || process.env.DATABASE_URL);
process.env.DATABASE_URL = databaseUrl;
const directUrl = process.env.DIRECT_URL || databaseUrl;
function minioEndpoint(value?: string): string {
  const endpoint = value?.trim();
  if (!endpoint) return '';
  if (/^https?:\/\//i.test(endpoint)) return withoutTrailingSlashes(endpoint);
  const scheme = process.env.MINIO_USE_SSL?.toLowerCase() === 'true' ? 'https' : 'http';
  const url = new URL(`${scheme}://${endpoint}`);
  if (!url.port && process.env.MINIO_PORT) url.port = process.env.MINIO_PORT;
  return withoutTrailingSlashes(url.href);
}

// A provider's bucket and credentials must be resolved together so a legacy
// AWS credential never gets used to sign requests against a MinIO endpoint.
const useMinio = !process.env.S3_ENDPOINT && !process.env.S3_BUCKET &&
  Boolean(process.env.MINIO_ENDPOINT || process.env.MINIO_BUCKET);
const s3Endpoint = process.env.S3_ENDPOINT ||
  (useMinio ? minioEndpoint(process.env.MINIO_ENDPOINT) : process.env.AWS_S3_ENDPOINT) || '';
const s3Bucket = useMinio
  ? (s3Endpoint ? process.env.MINIO_BUCKET || '' : '')
  : process.env.S3_BUCKET || process.env.AWS_S3_BUCKET || process.env.AWS_BUCKET || '';
const s3Region = process.env.S3_REGION ||
  (useMinio ? process.env.MINIO_REGION : process.env.AWS_S3_REGION || process.env.AWS_REGION) || 'us-east-1';
const s3PublicEndpoint = withoutTrailingSlashes(process.env.S3_PUBLIC_ENDPOINT ||
  (useMinio ? minioEndpoint(process.env.MINIO_PUBLIC_ENDPOINT) : '') || s3Endpoint);
const s3PublicUrl = process.env.S3_PUBLIC_URL || (useMinio ? process.env.MINIO_PUBLIC_URL : '') || (
  !s3Bucket ? '' : s3PublicEndpoint
    ? `${s3PublicEndpoint}/${s3Bucket}`
    : `https://${s3Bucket}.s3.${s3Region}.amazonaws.com`
);

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 4000,
  DATABASE_URL: databaseUrl,
  DIRECT_URL: directUrl,
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID || '',
  TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET || '',
  APP_URL: withoutTrailingSlashes(process.env.APP_URL || process.env.VITE_APP_URL || process.env.FRONTEND_URL || 'https://hrsystem.opssolution.tech'),
  FRONTEND_URL: process.env.FRONTEND_URL || process.env.VITE_APP_URL || process.env.CLIENT_URL || process.env.APP_URL || '',
  CORS_ORIGIN: process.env.CORS_ORIGIN || '',
  REDIS_URL: process.env.REDIS_URL || '',
  REDIS_HOST: process.env.REDIS_HOST || '127.0.0.1',
  REDIS_PORT: Number(process.env.REDIS_PORT) || 6379,
  REDIS_PASSWORD: process.env.REDIS_PASSWORD || '',
  REDIS_TLS: process.env.REDIS_TLS === 'true',

  // Local auth stack. Access and refresh tokens are issued and verified by this API.
  AUTH_JWT_SECRET: process.env.AUTH_JWT_SECRET || '',
  ACCESS_TOKEN_TTL_SECONDS: Number(process.env.ACCESS_TOKEN_TTL_SECONDS) || 3600,
  REFRESH_TOKEN_TTL_DAYS: Number(process.env.REFRESH_TOKEN_TTL_DAYS) || 30,

  // S3-compatible object storage replaces the legacy upload/delete edge functions.
  // S3_ENDPOINT is used for server-side operations; S3_PUBLIC_ENDPOINT is used
  // for presigning so browsers receive URLs they can actually reach (the compose
  // network name is not resolvable outside Docker). MinIO deployments can use
  // MINIO_ENDPOINT, MINIO_BUCKET, MINIO_ACCESS_KEY, and MINIO_SECRET_KEY, and
  // keep objects under two roots: MINIO_PUBLIC_PREFIX (`public`) and
  // MINIO_PRIVATE_PREFIX (`private`).
  S3_ENDPOINT: s3Endpoint,
  S3_PUBLIC_ENDPOINT: s3PublicEndpoint,
  S3_REGION: s3Region,
  S3_ACCESS_KEY_ID: (useMinio ? process.env.MINIO_ACCESS_KEY : process.env.S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID) || '',
  S3_SECRET_ACCESS_KEY: (useMinio ? process.env.MINIO_SECRET_KEY : process.env.S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY) || '',
  S3_BUCKET: s3Bucket,
  S3_PUBLIC_URL: withoutTrailingSlashes(s3PublicUrl),
<<<<<<< HEAD
  S3_AVATAR_PREFIX: useMinio ? `${process.env.MINIO_PUBLIC_PREFIX?.trim() || 'public'}/avatars/` : '',
  S3_ASSET_PHOTO_PREFIX: useMinio ? `${process.env.MINIO_PUBLIC_PREFIX?.trim() || 'public'}/it-assets/` : '',
  // MinIO buckets keep two roots: `public/` for anonymous-friendly photos and
  // `private/` for presigned-only documents and every other attachment.
  S3_PRIVATE_PREFIX: useMinio ? `${process.env.MINIO_PRIVATE_PREFIX?.trim() || 'private'}/` : '',
=======
<<<<<<< HEAD
  S3_AVATAR_PREFIX: `${publicPrefix}/avatars/`,
  S3_ASSET_PHOTO_PREFIX: `${publicPrefix}/it-assets/`,
  S3_PRIVATE_PREFIX: `${privatePrefix}/`,
=======
  S3_AVATAR_PREFIX: useMinio ? `${process.env.MINIO_PUBLIC_PREFIX?.trim() || 'public'}/avatars/` : '',
  S3_ASSET_PHOTO_PREFIX: useMinio ? `${process.env.MINIO_PUBLIC_PREFIX?.trim() || 'public'}/it-assets/` : '',
  // MinIO layout: documents under private/<module>/, images under public/<module>/.
  S3_PRIVATE_PREFIX: useMinio ? `${process.env.MINIO_PRIVATE_PREFIX?.trim() || 'private'}/` : '',
  S3_PUBLIC_PREFIX: useMinio ? `${process.env.MINIO_PUBLIC_PREFIX?.trim() || 'public'}/` : '',
>>>>>>> 12fd3665 (feat: organize s3 storage keys by module into private and public prefixes)
>>>>>>> da0f05e7 (fix)
  S3_UPLOAD_URL_TTL_SECONDS: Number(process.env.S3_UPLOAD_URL_TTL_SECONDS) || 300,
  S3_DOWNLOAD_URL_TTL_SECONDS: Number(process.env.S3_DOWNLOAD_URL_TTL_SECONDS) || 300,
};

