import { Router } from 'express';
import { storageController } from '../controllers/storage.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { StorageUploadUrlSchema, StorageKeySchema } from '../validators/storage.validator.js';

const router = Router();

// Object storage endpoints (port of the s3-upload / s3-delete / r2-upload /
// r2-delete edge functions). Any authenticated user may request presigned URLs
// or delete objects, matching the previous edge-function permission model.
router.post('/upload-url', authenticate, validate(StorageUploadUrlSchema), storageController.uploadUrl);
router.post('/download-url', authenticate, validate(StorageKeySchema), storageController.downloadUrl);
router.post('/delete', authenticate, validate(StorageKeySchema), storageController.deleteObject);

export const storageRoutes = router;
