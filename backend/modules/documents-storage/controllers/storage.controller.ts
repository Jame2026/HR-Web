import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { StorageService, storageService } from '../../../shared/storage/storage.service.js';
import { env } from '../../../config/env.js';
import { requireAssetManagement } from '../../it-management/assets/services/it-asset-access.js';
import { avatarOwnerFolder } from '../services/avatar-folder.js';
import { physicalStorageKey } from '../../../utils/storage-key.js';

export class StorageController extends BaseController {
  constructor(private readonly service: StorageService = storageService) {
    super();
  }

  uploadUrl = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { key, contentType } = req.body;
      const [group, feature, owner, file, extra] = (key as string).split('/');
      const isRaster = /^image\/(?:jpeg|png|webp|gif|avif)$/i.test(contentType ?? '');
      const user = req.user;
      const isProfilePhoto = group === 'avatars' && feature === 'avatars' && user &&
        owner === user.id && /^[a-z0-9_.-]+$/i.test(file ?? '') && extra === undefined &&
        isRaster;
      const isAssetPhoto = group === 'avatars' && feature === 'assets' && owner === 'inventory-photos' &&
        /^[a-z0-9_.-]+$/i.test(file ?? '') && extra === undefined && isRaster;
      let uploadKey = key;
      if (env.S3_AVATAR_PREFIX && isProfilePhoto) {
        uploadKey = `${env.S3_AVATAR_PREFIX}${await avatarOwnerFolder(user)}/${file}`;
        return this.ok(res, await this.service.createUploadUrl(uploadKey, contentType, { 'avatar-owner': user.id }));
      }
      if (env.S3_ASSET_PHOTO_PREFIX && isAssetPhoto) {
        await requireAssetManagement(req);
        uploadKey = `${env.S3_ASSET_PHOTO_PREFIX}${file}`;
<<<<<<< HEAD
      } else if (env.S3_PRIVATE_PREFIX && !/^(?:public|private)\//.test(uploadKey)) {
        // MinIO: everything that is not a public photo lives under private/.
        uploadKey = `${env.S3_PRIVATE_PREFIX}${uploadKey}`;
=======
      } else {
        // Store by module: documents -> private/<module>/, images -> public/<module>/ (folders are created on first upload).
        uploadKey = physicalStorageKey(key, { privatePrefix: env.S3_PRIVATE_PREFIX, publicPrefix: env.S3_PUBLIC_PREFIX });
>>>>>>> 12fd3665 (feat: organize s3 storage keys by module into private and public prefixes)
      }
      const result = await this.service.createUploadUrl(uploadKey, contentType);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  downloadUrl = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.createDownloadUrl(req.body.key);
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
