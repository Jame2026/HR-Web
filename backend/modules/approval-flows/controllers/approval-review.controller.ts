import { jsonRouteHandler } from '../middleware/approval-flow.middleware.js';
import { decisionBodySchema, idSchema, previewQuerySchema } from '../validators/approval-flow.validator.js';
import { decideApproval, previewApproval, reviewApproval } from '../services/approval-operation.service.js';

export const preview = jsonRouteHandler(req => previewApproval(req, previewQuerySchema.parse(req.query)));

export const review = jsonRouteHandler(req => reviewApproval(req, idSchema.parse(req.params.id)));

export const decide = jsonRouteHandler(req =>
  decideApproval(req, idSchema.parse(req.params.id), decisionBodySchema.parse(req.body)));
