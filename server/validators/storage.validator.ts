import { z } from 'zod';

// Object keys must be relative paths inside the bucket: no traversal, no
// absolute paths, no backslashes or control characters.
const objectKey = z
  .string()
  .min(1, 'Missing or invalid key')
  .max(512, 'Key is too long')
  .refine((key) => !key.startsWith('/') && !key.startsWith('\\'), 'Key must be a relative path')
  .refine((key) => !key.includes('..'), 'Key must not contain path traversal')
  .refine((key) => !/[\\\x00-\x1f]/.test(key), 'Key contains invalid characters');

export const StorageUploadUrlSchema = z.object({
  key: objectKey,
  contentType: z.string().max(255).optional(),
});

export type StorageUploadUrlDTO = z.infer<typeof StorageUploadUrlSchema>;

export const StorageKeySchema = z.object({
  key: objectKey,
});

export type StorageKeyDTO = z.infer<typeof StorageKeySchema>;
