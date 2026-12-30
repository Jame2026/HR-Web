import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { meetingRoomAdminController } from '../meeting-rooms/controllers/meeting-room-admin.controller.js';
import { meetingRoomsController } from '../meeting-rooms/controllers/meeting-rooms.controller.js';
import { trainingRoomLookupController, trainingSchedulingController } from '../training/controllers/training-scheduling.controller.js';
import { trainingController } from '../training/controllers/training.controller.js';

const router = Router();
router.use(authenticate);
router.use(trainingRoomLookupController);
router.use(meetingRoomAdminController);
router.use(meetingRoomsController);
router.use(trainingSchedulingController);
router.use(trainingController);

export const meetingsTrainingRoutes = router;
