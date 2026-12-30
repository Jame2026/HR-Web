import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/http-error.js';
import { logger } from '../../config/logger.js';
import { env } from '../../config/env.js';
import { Prisma } from '@prisma/client';
import { databaseConflictMessage } from '../../utils/database-conflict.js';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  const reqId = req.id ? `[req:${req.id.slice(0, 8)}]` : '';

  // express.json() raises body-parser errors before a route handler runs.
  // Treat malformed client JSON as a 400 and keep parser internals out of the
  // API response instead of reporting it as an internal server failure.
  if ((err as Error & { type?: string }).type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body',
      ...(req.id ? { requestId: req.id } : {}),
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
      ...(req.id ? { requestId: req.id } : {}),
    });
  }

  const conflict = databaseConflictMessage(err);
  if (conflict) {
    return res.status(409).json({ success: false, message: conflict, ...(req.id ? { requestId: req.id } : {}) });
  }

  // Unhandled internal errors
  logger.error(`${reqId} [Unhandled Internal Error]:`, err);

  // Connector errors can include SQL, paths and full failing rows. Keep those
  // details in server logs, including when running the app in development.
  if (err instanceof Prisma.PrismaClientKnownRequestError || err instanceof Prisma.PrismaClientUnknownRequestError || err instanceof Prisma.PrismaClientValidationError || err instanceof Prisma.PrismaClientInitializationError) {
    return res.status(500).json({
      success: false,
      message: 'The database could not save this change. Please contact your administrator.',
      ...(req.id ? { requestId: req.id } : {}),
    });
  }

  return res.status(500).json({
    success: false,
    message: env.NODE_ENV === 'production' 
      ? 'Internal server error occurred' 
      : err.message || 'Internal server error',
    ...(req.id ? { requestId: req.id } : {}),
    ...(env.NODE_ENV !== 'production' && err.stack ? { stack: err.stack } : {}),
  });
}
