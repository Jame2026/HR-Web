import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { meetingRoomsController } from '../meeting-rooms/controllers/meeting-rooms.controller.js';
import { trainingRoomLookupController, trainingSchedulingController } from '../training/controllers/training-scheduling.controller.js';

const router = Router();
router.use(authenticate);
router.use(trainingRoomLookupController);
router.use(meetingRoomsController);
router.use(trainingSchedulingController);

export const meetingsTrainingRoutes = router;
