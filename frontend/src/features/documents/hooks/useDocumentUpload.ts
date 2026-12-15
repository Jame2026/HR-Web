import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useRef, useCallback } from "react";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import { MAX_FILE_SIZE_BYTES, MAX_FILE_SIZE_MB } from "../constants";

export function useDocumentUpload() {
  const [fileUpload, setFileUpload] = useState<File | null>(null);
  const [fileLink, setFileLink] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetUploadState = useCallback(() => {
    setFileUpload(null);
    setFileLink("");
    setDragOver(false);
  }, []);

  const uploadFileToStorage = useCallback(
    async (fallbackTitle: string) => {
      let finalFileUrl = fileLink.trim() || null;
      let finalFileName = fileUpload ? fileUpload.name : fallbackTitle;
      let finalFileSize: number | null = fileUpload?.size ?? null;
      let finalFileType = fileUpload ? fileUpload.name.split(".").pop()?.toLowerCase() || "docx" : "pdf";

      if (fileUpload) {
        if (fileUpload.size > MAX_FILE_SIZE_BYTES) {
          toast(appUiText("File too large"), appUiText("File exceeds {{value0}}MB limit", { value0: (MAX_FILE_SIZE_MB) }), "error");
          throw new Error(`File exceeds ${MAX_FILE_SIZE_MB}MB limit`);
        }
        if (!['pdf', 'docx', 'xlsx', 'pptx', 'jpg', 'png'].includes(finalFileType)) {
          toast(appUiText("Unsupported file type"), appUiText("Choose a PDF, DOCX, XLSX, PPTX, JPG, or PNG file."), "error");
          throw new Error("Unsupported document file type");
        }
        const s3Item = await uploadFileToS3(fileUpload, { purpose: "company-document" });
        finalFileUrl = s3Item.url;
        finalFileName = s3Item.name;
      }

      return { finalFileUrl, finalFileName, finalFileSize, finalFileType };
    },
    [fileUpload, fileLink]
  );

  return {
    fileUpload,
    setFileUpload,
    fileLink,
    setFileLink,
    dragOver,
    setDragOver,
    fileInputRef,
    resetUploadState,
    uploadFileToStorage,
  };
}
