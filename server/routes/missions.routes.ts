import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../middleware/validation/validate.middleware.js';
import { missionsController } from '../controllers/missions.controller.js';
import {
  ListMissionsSchema,
  MissionCreateSchema,
  MissionUpdateSchema,
} from '../validators/missions.validator.js';

const router = Router();
router.use(authenticate);

router.get('/types', missionsController.getTypes);
router.put('/types', missionsController.saveTypes);
router.get('/creation-context', missionsController.getCreationContext);
router.get('/', validateQuery(ListMissionsSchema), missionsController.list);
router.post('/', validateBody(MissionCreateSchema), missionsController.create);
router.post('/scheduled-task', missionsController.submitScheduledTask);
router.get('/:id', missionsController.getOne);
router.get('/:id/comments', missionsController.getComments);
router.post('/:id/comments', missionsController.addComment);
router.patch('/:id', validateBody(MissionUpdateSchema), missionsController.update);
router.delete('/:id', missionsController.remove);

export const missionsRoutes = router;
