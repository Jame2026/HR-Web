import { Router } from 'express';
import { timeRequestController } from '../controllers/time-request.controller.js';

/** HTTP endpoint mapping only; request handling lives in TimeRequestController. */
export const timeRequestRoutes: Router = timeRequestController.router;
