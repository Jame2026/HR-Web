import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { StorageService, storageService } from '../../../shared/storage/storage.service.js';
import { env } from '../../../config/env.js';
import { requireAssetManagement } from '../../it-management/assets/services/it-asset-access.js';
import { avatarOwnerFolder } from '../services/avatar-folder.js';
import { physicalStorageKey } from '../../../utils/storage-key.js';

export function getHttpsStorageProxyOrigin(req: Request): string | undefined {
  // When .env configures a plain HTTP MinIO IP/endpoint, browsers on an HTTPS
  // origin block direct HTTP uploads as Mixed Content. Sign against the HTTPS
  // origin instead so the reverse proxy can forward /<bucket>/* to MinIO.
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
      const { key, contentType } = req.body;
      const publicEndpoint = getHttpsStorageProxyOrigin(req);
      const [group, feature, owner, file, extra] = (key as string).split('/');
      const isRaster = /^image\/(?:jpeg|png|webp|gif|avif)$/i.test(contentType ?? '');
      const user = req.user;
      const isProfilePhoto = group === 'avatars' && feature === 'avatars' &&
        owner !== undefined && owner === user?.id &&
        /^[a-z0-9_.-]+$/i.test(file ?? '') && extra === undefined && isRaster;
      const isAssetPhoto = group === 'avatars' && feature === 'assets' && owner === 'inventory-photos' &&
        /^[a-z0-9_.-]+$/i.test(file ?? '') && extra === undefined && isRaster;
      let uploadKey = key;
      if (env.S3_AVATAR_PREFIX && isProfilePhoto && user) {
        uploadKey = `${env.S3_AVATAR_PREFIX}${await avatarOwnerFolder(user)}/${file}`;
        return this.ok(res, await this.service.createUploadUrl(uploadKey, contentType, { 'avatar-owner': user.id }, publicEndpoint));
      }
      if (isAssetPhoto) await requireAssetManagement(req);
      if (env.S3_ASSET_PHOTO_PREFIX && isAssetPhoto) {
        uploadKey = `${env.S3_ASSET_PHOTO_PREFIX}${file}`;
      } else {
        // Store by module: documents -> private/<module>/, images -> public/<module>/ (folders are created on first upload).
        uploadKey = physicalStorageKey(key, { privatePrefix: env.S3_PRIVATE_PREFIX, publicPrefix: env.S3_PUBLIC_PREFIX });
      }
      const result = await this.service.createUploadUrl(uploadKey, contentType, undefined, publicEndpoint);
      return this.ok(res, result);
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
      if (req.body.key.startsWith('public/it-assets/') ||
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
