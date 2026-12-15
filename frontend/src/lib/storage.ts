import { uploadFileToS3, type UploadTarget } from "./s3-storage";

/**
 * Uploads a document or media file and returns its URL.
 * The server chooses the folder from the target's purpose and owner.
 */
export async function uploadFile(target: UploadTarget, file: File): Promise<string> {
  const s3Item = await uploadFileToS3(file, target);
  return s3Item.url;
}
