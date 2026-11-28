import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { StorageService, storageService } from '../../../shared/storage/storage.service.js';
import { env } from '../../../config/env.js';

export class StorageController extends BaseController {
  constructor(private readonly service: StorageService = storageService) {
    super();
  }

  uploadUrl = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { key, contentType } = req.body;
      const [group, feature, owner, file, extra] = (key as string).split('/');
      const isProfilePhoto = group === 'avatars' && feature === 'avatars' &&
        owner === req.user?.id && /^[a-z0-9_.-]+$/i.test(file ?? '') && extra === undefined &&
        /^image\/(?:jpeg|png|webp|gif|avif)$/i.test(contentType ?? '');
      const uploadKey = env.S3_AVATAR_PREFIX && isProfilePhoto ? `${env.S3_AVATAR_PREFIX}${owner}/${file}` : key;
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
      await this.service.deleteObject(req.body.key);
      return this.ok(res, { success: true });
    } catch (err) {
      next(err);
    }
  };
}

export const storageController = new StorageController();
