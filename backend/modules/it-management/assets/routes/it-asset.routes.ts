import { Router } from 'express';
import { employeeController } from '../../../employees/controllers/employee.controller.js';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { validateBody } from '../../../../middleware/validation.middleware.js';
import { itAssetController } from '../controllers/it-asset.controller.js';
import { z } from 'zod';
import { ValidationError } from '../../../../utils/http-error.js';
import { itAssetSchema } from '../../validators/it-asset.validator.js';
import { assetTagging } from '../controllers/it-asset-tagging.controller.js';
import {
    assetBrands,
    assetBranchModels,
    assetPurposes,
    assetStatusTypes,
} from '../controllers/it-asset-purposes.controller.js';

import { assetCategories } from '../controllers/it-asset-categories.controller.js';
import { assetConditions } from '../controllers/it-asset-conditions.controller.js';
import { assetCategoryTypes } from '../controllers/it-asset-category-types.controller.js';
import {
    assetRequestOptions,
    assetRequests,
    decideAssetRequest,
} from '../controllers/it-asset-requests.controller.js';
import { assetApprovalSettings } from '../controllers/it-asset-approval-settings.controller.js';
import { assetMovementPlan } from '../controllers/it-asset-movement.controller.js';
import { assetStatuses } from '../controllers/it-asset-statuses.controller.js';

const router = Router();
router.use(authenticate);
router.param('id', (_req, _res, next, id) => {
    next(z.uuid().safeParse(id).success ? undefined : new ValidationError('Invalid asset record ID'));
});
router.get('/catalog', employeeController.assetCatalog);
router.get('/employees/:id', employeeController.assets);
router.get('/statuses', assetStatuses);
router.post('/statuses', assetStatuses);
router.put('/statuses/:id', assetStatuses);
router.delete('/statuses/:id', assetStatuses);
router.get('/approval-settings', assetApprovalSettings);
router.put('/approval-settings', assetApprovalSettings);
router.get('/requests/options', assetRequestOptions);
router.get('/requests', assetRequests);
router.post('/requests', assetRequests);
router.post('/requests/:id/decisions', decideAssetRequest);
router.get('/categories', assetCategories);
router.get('/tagging', assetTagging);
router.put('/tagging', assetTagging);
router.put('/categories', assetCategories);
router.get('/conditions', assetConditions);
router.get('/purposes', assetPurposes);
router.put('/purposes', assetPurposes);
router.get('/branch-models', assetBranchModels);
router.put('/branch-models', assetBranchModels);
router.get('/brands', assetBrands);
router.put('/brands', assetBrands);
router.get('/status-types', assetStatusTypes);
router.put('/status-types', assetStatusTypes);
router.put('/conditions', assetConditions);
router.get('/category-types', assetCategoryTypes);
router.put('/category-types', assetCategoryTypes);
router.post('/import', itAssetController.importAssetInventory);
router.post('/', validateBody(itAssetSchema), itAssetController.createAssetInventory);
router.put('/:id/movement-plan', assetMovementPlan);
router.delete('/:id/movement-plan', assetMovementPlan);
router.get('/:id', itAssetController.getAssetDetails);
router.patch('/:id', validateBody(itAssetSchema.partial().refine(body => Object.keys(body).length > 0, 'Provide asset fields to update')), itAssetController.updateAssetInventory);
router.delete('/:id', itAssetController.deleteAssetInventory);
export const itAssetRoutes = router;
