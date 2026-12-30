import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { ValidationError } from '../../../utils/http-error.js';

export function parse<T extends z.ZodType>(schema: T, value: unknown, message: string): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError(message, z.flattenError(result.error));
  return result.data;
}

/** Wraps a handler's return value in the `{ success, data }` envelope. */
export const reply = (work: (req: Request) => Promise<unknown>, status = 200): RequestHandler => async (req, res, next) => {
  try { res.status(status).json({ success: true, data: await work(req) }); } catch (error) { next(error); }
};
