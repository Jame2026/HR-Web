import { z } from 'zod';
import { UPLOAD_PURPOSE_NAMES } from '../../../utils/storage-layout.js';

// Object keys must be relative paths inside the bucket: no traversal, no
// absolute paths, no backslashes or control characters.
const objectKey = z
  .string()
  .min(1, 'Missing or invalid key')
  .max(512, 'Key is too long')
  .refine((key) => !key.startsWith('/') && !key.startsWith('\\'), 'Key must be a relative path')
  .refine((key) => !key.includes('..'), 'Key must not contain path traversal')
  .refine((key) => !/[\\\x00-\x1f]/.test(key), 'Key contains invalid characters');

/** Uploads name what the file is and whose it is; the server chooses the path. */
export const StorageUploadUrlSchema = z.object({
  purpose: z.enum(UPLOAD_PURPOSE_NAMES),
  ownerId: z.uuid().nullable().optional(),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().max(255).optional(),
}).strict();

export type StorageUploadUrlDTO = z.infer<typeof StorageUploadUrlSchema>;

export const StorageKeySchema = z.object({
  key: objectKey,
});

export type StorageKeyDTO = z.infer<typeof StorageKeySchema>;
