import { uploadMultipleFilesToS3 } from "@/lib/s3-storage";
import type { CandidateDocument } from "../types";

/**
 * Upload documents under an existing candidate record so storage authorization can check its owner.
 */
export async function uploadCandidateFiles(filesList: File[], candidateId: string): Promise<CandidateDocument[]> {
  if (filesList.length === 0) return [];
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidateId)) {
    throw new Error('Save the candidate before uploading documents');
  }

  const s3Items = await uploadMultipleFilesToS3(filesList, `candidates/${candidateId}/documents`);
  return s3Items.map((item) => ({
    name: item.name,
    url: item.url,
    size: item.size,
    type: item.type,
    uploaded_at: new Date().toISOString(),
  }));
}

