import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { StorageService, storageService } from '../../../shared/storage/storage.service.js';
import { env } from '../../../config/env.js';
import { requireAssetManagement } from '../../it-management/assets/services/it-asset-access.js';
import { prepareLayoutUpload } from '../services/storage-layout-access.js';
import type { StorageUploadUrlDTO } from '../validators/storage.validator.js';

export function getHttpsStorageProxyOrigin(req: Request): string | undefined {
  if (!env.S3_PUBLIC_ENDPOINT.toLowerCase().startsWith('http://')) {
    return undefined;
  }

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  if (forwardedProto === 'https' && forwardedHost && /^[a-z0-9.-]+(?::\d+)?$/i.test(forwardedHost)) {
    return `https://${forwardedHost}`;
  }

  for (const raw of [req.headers.origin, req.headers.referer]) {
    if (typeof raw !== 'string' || !raw.startsWith('https://')) continue;
    try {
      return new URL(raw).origin;
    } catch {
      // ignore invalid URL header
    }
  }

  return undefined;
}

export class StorageController extends BaseController {
  constructor(private readonly service: StorageService = storageService) {
    super();
  }

  uploadUrl = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as StorageUploadUrlDTO;
      const { key, metadata, fixedName } = await prepareLayoutUpload(req, body);
      const result = await this.service.createUploadUrl(key, body.contentType ?? '', metadata, getHttpsStorageProxyOrigin(req));
      // Photos and logos keep one name per record; a version stops browsers showing the old image.
      return this.ok(res, fixedName ? { ...result, publicUrl: `${result.publicUrl}?v=${Date.now()}` } : result);
    } catch (err) {
      next(err);
    }
  };

  downloadUrl = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.createDownloadUrl(req.body.key, getHttpsStorageProxyOrigin(req));
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  deleteObject = async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Older IT-asset files; files in the new layout were checked by storageLayoutAccess.
      if (req.body.key.startsWith('public/it-assets/') || req.body.key.startsWith('private/it-assets-docs/') ||
          (env.S3_ASSET_PHOTO_PREFIX && req.body.key.startsWith(env.S3_ASSET_PHOTO_PREFIX))) {
        await requireAssetManagement(req);
      }
      await this.service.deleteObject(req.body.key);
      return this.ok(res, { success: true });
    } catch (err) {
      next(err);
    }
  };
}

export const storageController = new StorageController();
