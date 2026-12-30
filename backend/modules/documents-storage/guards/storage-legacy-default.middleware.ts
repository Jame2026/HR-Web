import type { RequestHandler } from 'express';
import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError } from '../../../utils/http-error.js';
import { legacyKeyRule } from '../services/legacy-key-rule.js';
import { hasAnyModule } from '../services/storage-layout-access.js';

export const storageLegacyDefault: RequestHandler = async (req, _res, next) => {
  try {
    const key = req.body.key as string;
    const action = req.route?.path === '/delete' ? 'write' : 'read';
    const rule = legacyKeyRule({ key, action, openPrefixes: [env.S3_AVATAR_PREFIX, env.S3_ASSET_PHOTO_PREFIX].filter(Boolean) as string[] });
    if (rule === 'guarded' || rule === 'open') return next();
    if (rule !== 'never') {
      if (rule.length && await hasAnyModule(req, rule)) return next();
      if ((await getModuleAccess(req, 'documents')).global) return next();
    }
    logger.warn(`[Storage] Refused ${action} of an uncovered key under "${key.split('/').slice(0, 2).join('/')}"`);
    return next(new ForbiddenError('You do not have access to this file'));
  } catch (error) { return next(error); }
};
