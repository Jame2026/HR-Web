import type { Request } from 'express';
import { storageService } from '../../../shared/storage/storage.service.js';
import { getHttpsStorageProxyOrigin } from '../controllers/storage.controller.js';
import { ValidationError } from '../../../utils/http-error.js';

export function assertStorageUrl(req: Request, field: string, value: unknown, current?: unknown): void {
  if (value === undefined || value === null || value === '' || value === current) return;
  if (typeof value !== 'string' || !storageService.keyFromPublicUrl(value, getHttpsStorageProxyOrigin(req))) {
    throw new ValidationError(`${field} must be a file uploaded to this system`);
  }
}
