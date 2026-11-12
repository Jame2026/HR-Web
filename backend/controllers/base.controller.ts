import { Response } from 'express';
import { PageResult } from '../types/pagination.types.js';

// Prisma maps PostgreSQL BIGINT columns to JavaScript bigint values, which
// Express cannot pass to JSON.stringify directly.  Convert them at the API
// boundary while preserving their exact value for the client.
function jsonSafe<T>(value: T): T {
  if (value === undefined) return value;
  return JSON.parse(JSON.stringify(value, (_key, candidate) =>
    typeof candidate === 'bigint' ? candidate.toString() : candidate
  )) as T;
}

export abstract class BaseController {
  protected ok<T>(res: Response, data: T, message = 'Success'): Response {
    return res.status(200).json({
      success: true,
      message,
      data: jsonSafe(data),
    });
  }

  protected created<T>(res: Response, data: T, message = 'Resource created successfully'): Response {
    return res.status(201).json({
      success: true,
      message,
      data: jsonSafe(data),
    });
  }

  protected paginated<T>(res: Response, result: PageResult<T>, message = 'Success'): Response {
    return res.status(200).json({
      success: true,
      message,
      data: jsonSafe(result.items),
      pagination: jsonSafe(result.meta),
    });
  }

  protected noContent(res: Response): Response {
    return res.status(204).send();
  }
}
