import { randomUUID } from 'node:crypto';
import { prisma } from '../../../../config/database.js';
import { storageService, type StorageService } from '../../../../shared/storage/storage.service.js';
import { AppError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { logger } from '../../../../config/logger.js';
import { canManageCourse } from '../training-rules.js';
import { findVisibleCourse, type TrainingCaller, type TrainingDb } from './training.service.js';

export const MAX_COVER_BYTES = 5 * 1024 * 1024;
export const COVER_TOO_LARGE = 'Cover image must be 5 MB or smaller';

/** Type from the file's first bytes; the request's Content-Type is not trusted. */
export function detectImage(body: Buffer): { extension: string; contentType: string } | null {
  if (body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { extension: 'jpg', contentType: 'image/jpeg' };
  if (body.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return { extension: 'png', contentType: 'image/png' };
  if (body.toString('latin1', 0, 4) === 'RIFF' && body.toString('latin1', 8, 12) === 'WEBP') return { extension: 'webp', contentType: 'image/webp' };
  return null;
}

export function createTrainingCoverService(db: TrainingDb = prisma, storage: Pick<StorageService, 'putObject' | 'deleteObject'> = storageService) {
  async function manageable(access: TrainingCaller, id: string) {
    const course = await findVisibleCourse(db, access, id);
    if (!canManageCourse(access, course.branch_id)) throw new ForbiddenError('You cannot edit this course');
    return course;
  }

  /** Only keys this service wrote are deleted; a failure leaves an orphan and is logged. */
  async function discard(key: string | null) {
    if (!key?.startsWith('public/training-covers/')) return;
    try { await storage.deleteObject(key); } catch (error) { logger.warn(`Could not delete training cover ${key}: ${String(error)}`); }
  }

  return {
    async set(access: TrainingCaller, id: string, body: unknown) {
      const course = await manageable(access, id);
      if (Buffer.isBuffer(body) && body.length > MAX_COVER_BYTES) throw new AppError(COVER_TOO_LARGE, 413);
      const type = Buffer.isBuffer(body) ? detectImage(body) : null;
      if (!type) throw new ValidationError('Cover image must be a JPG, PNG or WebP file');
      const key = `public/training-covers/${course.id}/${randomUUID()}.${type.extension}`;
      await storage.putObject(key, body as Buffer, type.contentType);
      try {
        await db.training_courses.update({ where: { id: course.id }, data: { cover_image_url: key } });
      } catch (error) {
        await discard(key);
        throw error;
      }
      await discard(course.cover_image_url);
      return { branchId: course.branch_id };
    },
    async remove(access: TrainingCaller, id: string) {
      const course = await manageable(access, id);
      await db.training_courses.update({ where: { id: course.id }, data: { cover_image_url: null } });
      await discard(course.cover_image_url);
      return { branchId: course.branch_id };
    },
  };
}

export const trainingCoverService = createTrainingCoverService();
