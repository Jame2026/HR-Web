import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../../middleware/validation/validate.middleware.js';
import { missionsController } from '../missions/controllers/missions.controller.js';
import {
  ListMissionsSchema,
  MissionCreateSchema,
  MissionUpdateSchema,
  MissionCommentSchema,
  SaveMissionTypesSchema,
} from '../../../validators/missions.validator.js';

const router = Router();
router.use(authenticate);

router.get('/types', missionsController.getTypes);
router.put('/types', validateBody(SaveMissionTypesSchema), missionsController.saveTypes);
router.get('/creation-context', missionsController.getCreationContext);
router.get('/', validateQuery(ListMissionsSchema), missionsController.list);
router.post('/', validateBody(MissionCreateSchema), missionsController.create);
router.post('/scheduled-task', missionsController.submitScheduledTask);
router.get('/:id/team-notice', missionsController.getTeamNotice);
router.get('/:id', missionsController.getOne);
router.get('/:id/comments', missionsController.getComments);
router.post('/:id/comments', validateBody(MissionCommentSchema), missionsController.addComment);
router.put('/:id', validateBody(MissionUpdateSchema), missionsController.update);
router.post('/:id/void', missionsController.voidMission);
router.delete('/:id', missionsController.remove);

export const missionsRoutes = router;
