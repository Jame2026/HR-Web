import { Router, type RequestHandler } from 'express';
import { getHttpsStorageProxyOrigin, storageController } from '../controllers/storage.controller.js';
import { validate } from '../../../middleware/validation.middleware.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { StorageUploadUrlSchema, StorageKeySchema } from '../validators/storage.validator.js';
import { storageEmployeeAccess } from '../guards/storage-employee-access.middleware.js';
import { storageCandidateAccess } from '../guards/storage-candidate-access.middleware.js';
import { storageAvatarWriteAccess } from '../guards/storage-avatar-access.middleware.js';
import { storageWorkingOutsideAccess } from '../guards/storage-working-outside-access.middleware.js';
import { storageOnboardingAccess } from '../guards/storage-onboarding-access.middleware.js';
import { storageContractAccess } from '../guards/storage-contract-access.middleware.js';

import { storageService } from '../../../shared/storage/storage.service.js';

const router = Router();

const resolveStoredDownloadUrl: RequestHandler = (req, _res, next) => {
  if (typeof req.body?.url === 'string') {
    req.body = { key: storageService.keyFromPublicUrl(req.body.url, getHttpsStorageProxyOrigin(req)) };
  }
  next();
};

// Object storage endpoints replacing the legacy upload/delete edge functions.
// Any authenticated user may request presigned URLs
// or delete objects in other prefixes until those workflows are migrated.
router.post('/upload-url', authenticate, validate(StorageUploadUrlSchema), storageEmployeeAccess, storageCandidateAccess, storageAvatarWriteAccess, storageWorkingOutsideAccess, storageOnboardingAccess, storageContractAccess, storageController.uploadUrl);
router.post('/download-url', authenticate, resolveStoredDownloadUrl, validate(StorageKeySchema), storageEmployeeAccess, storageCandidateAccess, storageWorkingOutsideAccess, storageOnboardingAccess, storageContractAccess, storageController.downloadUrl);
router.post('/delete', authenticate, validate(StorageKeySchema), storageEmployeeAccess, storageCandidateAccess, storageAvatarWriteAccess, storageWorkingOutsideAccess, storageOnboardingAccess, storageContractAccess, storageController.deleteObject);

export const storageRoutes = router;
