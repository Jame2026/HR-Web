import type { Request } from 'express';
import { storageService } from '../../../../shared/storage/storage.service.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { getHttpsStorageProxyOrigin } from '../../../documents-storage/controllers/storage.controller.js';
import { assertMissionUpload } from '../../../documents-storage/services/storage-layout-access.js';
import { missionAttachments } from './mission-attachments.js';

export async function validateMissionAttachments(
  req: Request, ownerId: string, value?: string | null, current?: string | null,
) {
  const retained = new Set(missionAttachments(current).map(file => file.url));
  const keys = new Set<string>();
  for (const { url } of missionAttachments(value)) {
    if (retained.has(url)) continue;
    const key = storageService.keyFromPublicUrl(url, getHttpsStorageProxyOrigin(req));
    if (!key || keys.has(key)) throw new ValidationError('Invalid or duplicate mission attachment');
    keys.add(key);
  }
  await Promise.all([...keys].map(key => assertMissionUpload(req, key, ownerId)));
}
