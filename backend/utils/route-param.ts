import { ValidationError } from './http-error.js';

/** Named IDs and tokens must be single values, never wildcard parameter arrays. */
export function routeParam(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError('A non-empty path parameter is required');
  }
  return value;
}
