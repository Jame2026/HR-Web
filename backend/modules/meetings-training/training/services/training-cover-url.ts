import { storageService } from '../../../../shared/storage/storage.service.js';

export type CoverUrlResolver = (stored: string | null, origin?: string) => Promise<string | null>;

/**
 * cover_image_url holds a storage key (public/...). Like meeting-room images it is shown through the public URL,
 * built per request (HTTPS proxy origin); without one it is presigned. Older rows may already hold a URL.
 */
export const resolveCoverUrl: CoverUrlResolver = async (stored, origin) => {
  if (!stored || !stored.startsWith('public/')) return stored || null;
  const url = storageService.getPublicUrl(stored, origin);
  if (url) return url;
  return storageService.isConfigured() ? (await storageService.createDownloadUrl(stored, origin)).downloadUrl : null;
};
