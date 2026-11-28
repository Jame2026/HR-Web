import type { RequestHandler } from 'express';
import { ForbiddenError } from '../../../utils/http-error.js';
import { getStorageScopeSegments } from '../../../utils/storage-key.js';
import { env } from '../../../config/env.js';

/** Profile avatar writes are scoped to the authenticated account in the object key. */
export const storageAvatarWriteAccess: RequestHandler = (req, _res, next) => {
  const key = req.body.key as string;
  const publicPrefix = [env.S3_AVATAR_PREFIX, 'public/avatars/'].find((prefix) => prefix && key.startsWith(prefix));
  const segments = publicPrefix
    ? ['avatars', ...key.slice(publicPrefix.length).split('/')]
    : getStorageScopeSegments(key);
  if (segments[0] !== 'avatars') return next();
  if (!req.user?.id || segments[1] !== req.user.id || !segments[2]) {
    return next(new ForbiddenError('Avatar access is not permitted'));
  }
  return next();
};
