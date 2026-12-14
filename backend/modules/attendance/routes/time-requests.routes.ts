import { Router } from 'express';
import { timeRequestController } from '../controllers/time-request.controller.js';

/**
 * Expose the controller's authenticated Time Request routes.
 */
export const timeRequestRoutes: Router = timeRequestController.router;
