/** Images the API receives as raw bytes, stores itself, and serves back as URLs. */
import { randomUUID } from 'node:crypto';
import express, { type RequestHandler } from 'express';
import { storageService, type StorageService } from '../../../shared/storage/storage.service.js';
import { AppError, ValidationError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export type ImageStorage = Pick<StorageService, 'putObject' | 'deleteObject'>;
export type ImageUrlResolver = (stored: string | null, origin?: string) => Promise<string | null>;

/** Type from the file's first bytes; the request's Content-Type is not trusted. */
export function detectImage(body: Buffer): { extension: string; contentType: string } | null {
  if (body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { extension: 'jpg', contentType: 'image/jpeg' };
  if (body.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return { extension: 'png', contentType: 'image/png' };
  if (body.toString('latin1', 0, 4) === 'RIFF' && body.toString('latin1', 8, 12) === 'WEBP') return { extension: 'webp', contentType: 'image/webp' };
  return null;
}

/** Raw request body parser for an image upload; an oversized body answers 413 with `tooLarge`. */
export function rawImageBody(tooLarge: string): RequestHandler {
  const raw = express.raw({ type: () => true, limit: MAX_IMAGE_BYTES });
  return (req, res, next) => raw(req, res, (error?: unknown) => {
    next((error as { type?: string } | undefined)?.type === 'entity.too.large' ? new AppError(tooLarge, 413) : error);
  });
}

/** Validates size and type, then uploads under `folder` (a `public/.../` prefix). Returns the key. */
export async function storeImage(storage: ImageStorage, folder: string, body: unknown, label: string) {
  if (Buffer.isBuffer(body) && body.length > MAX_IMAGE_BYTES) throw new AppError(`${label} must be 5 MB or smaller`, 413);
  const type = Buffer.isBuffer(body) ? detectImage(body) : null;
  if (!type) throw new ValidationError(`${label} must be a JPG, PNG or WebP file`);
  const key = `${folder}/${randomUUID()}.${type.extension}`;
  await storage.putObject(key, body as Buffer, type.contentType);
  return key;
}

/** Only keys under `prefix` (written by the caller's feature) are deleted; a failure leaves an orphan and is logged. */
export async function discardImage(storage: ImageStorage, prefix: string, key: string | null) {
  if (!key?.startsWith(prefix)) return;
  try { await storage.deleteObject(key); } catch (error) { logger.warn(`Could not delete stored image ${key}: ${String(error)}`); }
}

/**
 * The column holds a storage key (public/...), shown through the public URL built per request (HTTPS proxy
 * origin); without one it is presigned. Older rows may already hold a URL.
 */
export const resolveImageUrl: ImageUrlResolver = async (stored, origin) => {
  if (!stored || !stored.startsWith('public/')) return stored || null;
  const url = storageService.getPublicUrl(stored, origin);
  if (url) return url;
  return storageService.isConfigured() ? (await storageService.createDownloadUrl(stored, origin)).downloadUrl : null;
};
