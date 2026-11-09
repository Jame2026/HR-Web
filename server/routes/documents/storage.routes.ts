import { Router } from 'express';
import { storageController } from '../../controllers/storage.controller.js';
import { validate } from '../../middleware/validation.middleware.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { StorageUploadUrlSchema, StorageKeySchema } from '../../validators/storage.validator.js';
import { storageEmployeeAccess } from '../../middleware/guards/storage-employee-access.middleware.js';
import { storageCandidateAccess } from '../../middleware/guards/storage-candidate-access.middleware.js';
import { storageAvatarWriteAccess } from '../../middleware/guards/storage-avatar-access.middleware.js';
import { storageWorkingOutsideAccess } from '../../middleware/guards/storage-working-outside-access.middleware.js';
import { storageOnboardingAccess } from '../../middleware/guards/storage-onboarding-access.middleware.js';
import { storageContractAccess } from '../../middleware/guards/storage-contract-access.middleware.js';

const router = Router();

// Object storage endpoints (port of the s3-upload / s3-delete / r2-upload /
// r2-delete edge functions). Any authenticated user may request presigned URLs
// or delete objects in other prefixes until those workflows are migrated.
router.post('/upload-url', authenticate, validate(StorageUploadUrlSchema), storageEmployeeAccess, storageCandidateAccess, storageAvatarWriteAccess, storageWorkingOutsideAccess, storageOnboardingAccess, storageContractAccess, storageController.uploadUrl);
router.post('/download-url', authenticate, validate(StorageKeySchema), storageEmployeeAccess, storageCandidateAccess, storageWorkingOutsideAccess, storageOnboardingAccess, storageContractAccess, storageController.downloadUrl);
router.post('/delete', authenticate, validate(StorageKeySchema), storageEmployeeAccess, storageCandidateAccess, storageAvatarWriteAccess, storageWorkingOutsideAccess, storageOnboardingAccess, storageContractAccess, storageController.deleteObject);

export const storageRoutes = router;
