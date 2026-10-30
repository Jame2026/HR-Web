import { uploadFileToS3 } from "./s3-storage";

/**
 * Uploads any document or media file directly to AWS S3.
 * Supabase Storage has been strictly disabled for files and documents
 * to guarantee all files are preserved in AWS S3.
 *
 * @param folder S3 folder/prefix (e.g. "documents", "onboarding-documents", "movements")
 * @param path Legacy path; onboarding uses its request ID to scope new objects
 * @param file The File object to upload
 * @returns The public AWS S3 URL
 */
export async function uploadFile(folder: string, path: string, file: File): Promise<string> {
  const targetFolder = folder ? folder.replace(/^\/+|\/+$/g, "") : "documents";
  let scopedFolder = targetFolder;
  if (targetFolder === "onboarding-documents") {
    const requestId = path.split("/")[0];
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)) {
      throw new Error("A valid onboarding request is required to upload this file.");
    }
    scopedFolder = `${targetFolder}/${requestId}`;
  }
  const s3Item = await uploadFileToS3(file, scopedFolder);
  return s3Item.url;
}

