import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../../utils/http-error.js';

/**
 * Must be used AFTER authenticate.
 * Asserts req.user and req.user.id are present so controllers
 * never need to repeat `if (!req.user?.id) throw new UnauthorizedError()`.
 */
export function requireUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user?.id) return next(new UnauthorizedError());
  next();
}
