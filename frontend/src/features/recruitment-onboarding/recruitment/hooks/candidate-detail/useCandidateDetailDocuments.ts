import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useRef, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { uploadMultipleFilesToS3 } from "@/lib/s3-storage";
import type { Candidate, CandidateDocument } from "../../types";

interface UseCandidateDetailDocumentsProps {
  id: string | undefined;
  candidate: Candidate | null;
  setCandidate: React.Dispatch<React.SetStateAction<Candidate | null>>;
}

export function useCandidateDetailDocuments({
  id,
  candidate,
  setCandidate,
}: UseCandidateDetailDocumentsProps) {
  const [uploadingResume, setUploadingResume] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadDocuments = useCallback(
    async (files: File[]) => {
      if (!id || files.length === 0) return;
      setUploadingResume(true);
      try {
        const s3Items = await uploadMultipleFilesToS3(files, { purpose: "candidate", ownerId: id });
        const newDocs: CandidateDocument[] = s3Items.map((item) => ({
          name: item.name,
          url: item.url,
          size: item.size,
          type: item.type,
          uploaded_at: new Date().toISOString(),
        }));

        const existingDocs: CandidateDocument[] =
          candidate?.documents ||
          (candidate?.resume_url
            ? [{ name: candidate.resume_name || "Resume", url: candidate.resume_url }]
            : []);

        const allDocs = [...existingDocs, ...newDocs];
        const primaryDoc = allDocs[0] || null;

        await api.put(`/recruitment/candidates/${id}/documents`, {
            documents: allDocs,
            resume_url: primaryDoc?.url || null,
            resume_name: primaryDoc?.name || null,
        });

        setCandidate((prev) =>
          prev
            ? {
                ...prev,
                documents: allDocs,
                resume_url: primaryDoc?.url || null,
                resume_name: primaryDoc?.name || null,
              }
            : prev
        );

        toast(appUiText("Files Uploaded"), appUiText("{{value0}} document(s) saved to AWS S3.", { value0: (files.length) }), "success");
      } catch (err) {
        console.error("Upload error:", err);
        toast(appUiText("Upload Failed"), err instanceof Error ? err.message : appUiText("Could not upload documents"), "error");
      } finally {
        setUploadingResume(false);
      }
    },
    [id, candidate, setCandidate]
  );

  const uploadResume = useCallback(
    async (file: File) => {
      await uploadDocuments([file]);
    },
    [uploadDocuments]
  );

  const uploadStageEvidence = useCallback(
    async (stageKey: string, file: File) => {
      if (!id) return;
      setUploadingResume(true);
      try {
        const s3Items = await uploadMultipleFilesToS3([file], { purpose: "candidate", ownerId: id });
        const uploadedItem = s3Items[0];
        if (!uploadedItem) throw new Error("File upload returned no data");

        const newDoc: CandidateDocument = {
          name: uploadedItem.name,
          url: uploadedItem.url,
          size: uploadedItem.size,
          type: uploadedItem.type,
          uploaded_at: new Date().toISOString(),
          stage_key: stageKey,
        };

        const existingDocs: CandidateDocument[] =
          candidate?.documents ||
          (candidate?.resume_url
            ? [{ name: candidate.resume_name || "Resume", url: candidate.resume_url, stage_key: "cv_received" }]
            : []);

        const allDocs = [...existingDocs, newDoc];

        await api.put(`/recruitment/candidates/${id}/documents`, { documents: allDocs });

        setCandidate((prev) => (prev ? { ...prev, documents: allDocs } : prev));
        toast(appUiText("Evidence Uploaded"), appUiText("Document attached to \"{{value0}}\" stage.", { value0: (stageKey) }), "success");
      } catch (err: any) {
        console.error("Evidence upload error:", err);
        toast(appUiText("Upload Failed"), err?.message || appUiText("Failed to upload stage evidence"), "error");
      } finally {
        setUploadingResume(false);
      }
    },
    [id, candidate, setCandidate]
  );

  const deleteDocument = useCallback(
    async (docUrl: string) => {
      if (!id || !candidate) return;
      const currentDocs =
        candidate.documents ||
        (candidate.resume_url ? [{ name: candidate.resume_name || "Resume", url: candidate.resume_url }] : []);
      const remaining = currentDocs.filter((d) => d.url !== docUrl);
      const primaryDoc = remaining[0] || null;

      try {
        await api.put(`/recruitment/candidates/${id}/documents`, {
            documents: remaining,
            resume_url: primaryDoc?.url || null,
            resume_name: primaryDoc?.name || null,
        });

        setCandidate((prev) =>
          prev
            ? {
                ...prev,
                documents: remaining,
                resume_url: primaryDoc?.url || null,
                resume_name: primaryDoc?.name || null,
              }
            : prev
        );

        toast(appUiText("Document Removed"), appUiText("File removed from candidate profile."), "success");
      } catch (err: any) {
        toast(appUiText("Error"), err?.message || appUiText("Could not remove file"), "error");
      }
    },
    [id, candidate, setCandidate]
  );

  return {
    fileInputRef,
    uploadingResume,
    uploadDocuments,
    uploadResume,
    uploadStageEvidence,
    deleteDocument,
  };
}
