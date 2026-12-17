import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { registerTimeRequestReadRoutes } from './time-request/time-request-read.routes.js';
import { registerHrReviewerRoutes } from './time-request/time-request-hr-reviewers.js';
import { registerTimeRequestWriteRoutes } from './time-request/time-request-write.routes.js';
import { registerTimeRequestDecisionRoutes } from './time-request/time-request-decision.routes.js';

export class TimeRequestController {
  readonly router = Router();

  constructor() {
    this.router.use(authenticate);
    registerTimeRequestReadRoutes(this.router);
    registerHrReviewerRoutes(this.router);
    registerTimeRequestWriteRoutes(this.router);
    registerTimeRequestDecisionRoutes(this.router);
  }
}

export const timeRequestController = new TimeRequestController();
