import type { RequestHandler } from 'express';
import { ForbiddenError } from '../../../utils/http-error.js';
import { getStorageScopeSegments } from '../../../utils/storage-key.js';
import { env } from '../../../config/env.js';
import { isLegacyAvatarOwnerFolder } from '../services/avatar-folder.js';
import { storageService } from '../../../shared/storage/storage.service.js';

/** Profile avatar writes are scoped to the authenticated account in the object key. */
export const storageAvatarWriteAccess: RequestHandler = async (req, _res, next) => {
  const key = req.body.key as string;
  const publicPrefix = [env.S3_AVATAR_PREFIX, 'public/avatars/'].find((prefix) => prefix && key.startsWith(prefix));
  const segments = publicPrefix
    ? ['avatars', ...key.slice(publicPrefix.length).split('/')]
    : getStorageScopeSegments(key);
  if (segments[0] !== 'avatars') return next();
  const userId = req.user?.id;
  const denied = () => new ForbiddenError('Avatar access is not permitted');
  if (!userId || !segments[2]) return next(denied());
  if (!publicPrefix) return next(segments[1] === userId ? undefined : denied());
  if (segments.length !== 3 || req.route?.path !== '/delete') return next(denied());
  if (isLegacyAvatarOwnerFolder(segments[1], userId)) return next();
  try {
    const metadata = await storageService.getObjectMetadata(key);
    return next(metadata?.['avatar-owner'] === userId ? undefined : denied());
  } catch (error) {
    return next(error);
  }
};
