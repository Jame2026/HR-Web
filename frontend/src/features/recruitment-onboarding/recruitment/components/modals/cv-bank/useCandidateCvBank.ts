import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo } from "react";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Candidate } from "../../../types";

export interface CvIngestionSettings {
  autoParseCv: boolean;
  duplicateDetection: boolean;
  ocrFallback: boolean;
  maxFileSizeMb: number;
  allowedFormats: string[];
}

export function useCandidateCvBank(
  candidates: Candidate[],
  onRefresh?: () => Promise<void> | void
) {
  const [activeTab, setActiveTab] = useState<"repository" | "settings">("repository");
  const [searchQuery, setSearchQuery] = useState("");
  const [formatFilter, setFormatFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [previewCandidate, setPreviewCandidate] = useState<Candidate | null>(null);
  const [reparsingId, setReparsingId] = useState<string | null>(null);

  const [settings, setSettings] = useState<CvIngestionSettings>({
    autoParseCv: true,
    duplicateDetection: true,
    ocrFallback: true,
    maxFileSizeMb: 15,
    allowedFormats: [".pdf", ".docx", ".doc", ".png", ".jpg", ".jpeg", ".webp"],
  });

  const candidatesWithCv = useMemo(() => {
    return candidates.filter((c) => Boolean(c.resume_url || (c.documents && c.documents.length > 0)));
  }, [candidates]);

  const filteredCandidates = useMemo(() => {
    return candidatesWithCv.filter((c) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.job_title || c.position || c.job_postings?.title || "").toLowerCase().includes(q) ||
        (c.skills || []).some((s) => s.toLowerCase().includes(q));

      const ext = (c.resume_name || c.resume_url || "").split(".").pop()?.toLowerCase() || "";
      const matchFormat =
        formatFilter === "all" ||
        (formatFilter === "pdf" && ext.includes("pdf")) ||
        (formatFilter === "word" && (ext.includes("doc") || ext.includes("docx"))) ||
        (formatFilter === "image" && ["png", "jpg", "jpeg", "webp"].includes(ext));

      const matchStage = stageFilter === "all" || c.stage === stageFilter;
      return matchSearch && matchFormat && matchStage;
    });
  }, [candidatesWithCv, searchQuery, formatFilter, stageFilter]);

  const handleReuploadCv = async (candidateId: string, file: File) => {
    try {
      toast(appUiText("Uploading"), appUiText("Uploading {{value0}} to AWS S3 storage...", { value0: (file.name) }), "info");
      const uploaded = await uploadFileToS3(file, { purpose: "candidate", ownerId: candidateId });
      const publicUrl = uploaded.url;
      await api.put(`/recruitment/candidates/${candidateId}/resume`, { resume_url: publicUrl, resume_name: file.name });

      toast(appUiText("CV Updated"), appUiText("Updated resume for candidate."), "success");
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      toast(appUiText("Upload Failed"), err.message || appUiText("Could not upload file"), "error");
    }
  };

  const handleSaveSettings = () => {
    toast(appUiText("Settings Saved"), appUiText("CV ingestion settings updated for this session."), "success");
  };

  return {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    formatFilter,
    setFormatFilter,
    stageFilter,
    setStageFilter,
    previewCandidate,
    setPreviewCandidate,
    reparsingId,
    setReparsingId,
    settings,
    setSettings,
    totalWithCv: candidatesWithCv.length,
    filteredCandidates,
    handleReuploadCv,
    handleSaveSettings,
  };
}
