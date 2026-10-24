import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../../utils/http-error.js';

function extractZodDetails(error: ZodError) {
  const issues = error.issues || (error as any).errors || [];
  return issues.map((e: any) => ({
    field: Array.isArray(e.path) ? e.path.join('.') : String(e.path || ''),
    message: e.message,
  }));
}

/**
 * Validate request body against a Zod schema
 */
export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new ValidationError('Invalid request body payload', extractZodDetails(error)));
      } else {
        next(error);
      }
    }
  };
}

/**
 * Backward compatibility alias for validateBody
 */
export const validate = validateBody;

/**
 * Validate query parameters against a Zod schema
 */
export function validateQuery(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.query = schema.parse(req.query) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new ValidationError('Invalid query parameters', extractZodDetails(error)));
      } else {
        next(error);
      }
    }
  };
}

/**
 * Validate URL route parameters against a Zod schema
 */
export function validateParams(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.params = schema.parse(req.params) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new ValidationError('Invalid path parameters', extractZodDetails(error)));
      } else {
        next(error);
      }
    }
  };
}
