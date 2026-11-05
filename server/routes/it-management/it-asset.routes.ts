import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validateBody } from '../../middleware/validation.middleware.js';
import { itAssetController } from '../../controllers/it-asset.controller.js';

const router = Router();
router.use(authenticate);
const assetSchema = z.object({
  name: z.string().trim().min(1).max(255), asset_tag: z.string().max(100).nullable().optional(), type: z.string().max(100).nullable().optional(),
  category: z.string().max(100).nullable().optional(), purchase_date: z.string().date().nullable().optional(), description: z.string().nullable().optional(),
  condition: z.string().max(100).nullable().optional(), price: z.number().min(0).nullable().optional(), price_currency: z.string().max(10).nullable().optional(),
  site: z.string().max(255).nullable().optional(), serial_number: z.string().max(255).nullable().optional(), branch_id: z.string().uuid().nullable().optional(),
  employee_id: z.string().uuid().nullable().optional(), status: z.string().max(100).optional(), photo_url: z.string().nullable().optional(), attachments: z.array(z.unknown()).optional(),
}).strict();
router.post('/', validateBody(assetSchema), (req, res, next) => itAssetController.create(req, res, next));
router.post('/assign-by-tags', (req, res, next) => itAssetController.assignByTags(req, res, next));
router.patch('/:id', validateBody(assetSchema.partial()), (req, res, next) => itAssetController.update(req, res, next));
router.delete('/:id', (req, res, next) => itAssetController.remove(req, res, next));
export const itAssetRoutes = router;
