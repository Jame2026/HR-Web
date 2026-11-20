import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { validateBody } from '../../../../middleware/validation.middleware.js';
import { itAssetController } from '../controllers/it-asset.controller.js';
import { itAssetSchema } from '../../validators/it-asset.validator.js';

import { assetCategories } from '../controllers/it-asset-categories.controller.js';
import { assetConditions } from '../controllers/it-asset-conditions.controller.js';
import { assetCategoryTypes } from '../controllers/it-asset-category-types.controller.js';
import { changeAssetRecord } from '../controllers/it-asset-record.controller.js';

const router = Router();
router.use(authenticate);
router.get('/mine', (req, res, next) => itAssetController.mine(req, res, next));
router.get('/categories', assetCategories);
router.put('/categories', assetCategories);
router.get('/conditions', assetConditions);
router.put('/conditions', assetConditions);
router.get('/category-types', assetCategoryTypes);
router.put('/category-types', assetCategoryTypes);
router.post('/assign', (req, res, next) => itAssetController.assignAsset(req, res, next));
router.put('/records/:recordId', changeAssetRecord);
router.delete('/records/:recordId', changeAssetRecord);
router.post('/', validateBody(itAssetSchema), (req, res, next) => itAssetController.create(req, res, next));
router.post('/assign-by-tags', (req, res, next) => itAssetController.assignByTags(req, res, next));
router.post('/:id/return', (req, res, next) => itAssetController.returnAsset(req, res, next));
router.put('/:id', validateBody(itAssetSchema.partial()), (req, res, next) => itAssetController.update(req, res, next));
router.delete('/:id', (req, res, next) => itAssetController.remove(req, res, next));
export const itAssetRoutes = router;
