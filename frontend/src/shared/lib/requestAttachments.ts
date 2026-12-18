import { deleteS3File, uploadFileToS3, type S3FileItem, type UploadTarget } from "@/lib/s3-storage";

export type RequestAttachment = { name: string; url: string };

export function readRequestFiles(value?: string | null, name?: string | null): RequestAttachment[] {
  if (!value) return [];
  if (!value.trimStart().startsWith("[")) return [{ url: value, name: name || "" }];
  const files: unknown = JSON.parse(value);
  if (!Array.isArray(files) || !files.every(file => typeof file?.url === "string" && typeof file.name === "string")) {
    throw new Error("Invalid attachments");
  }
  return files;
}

export function requestFileFields(files: RequestAttachment[]) {
  return {
    attachmentUrl: files.length > 1 ? JSON.stringify(files.map(({ url, name }) => ({ url, name }))) : files[0]?.url ?? null,
    attachmentName: files.length === 1 ? files[0].name : null,
  };
}

export async function uploadRequestFiles(files: File[], target: UploadTarget, onProgress?: (percent: number) => void) {
  const uploaded: S3FileItem[] = [];
  try {
    // Upload sequentially so storage can allocate distinct keys for similar filenames.
    for (const file of files) {
      uploaded.push(await uploadFileToS3(file, target, percent => {
        onProgress?.(Math.round((uploaded.length * 100 + percent) / files.length));
      }));
    }
    return uploaded;
  } catch (error) {
    await Promise.allSettled(uploaded.map(file => deleteS3File(file.key)));
    throw error;
  }
}
