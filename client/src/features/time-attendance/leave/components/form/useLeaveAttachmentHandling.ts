import { useState, useRef } from "react";
import type { LeaveFormData } from "../../types";

interface AttachmentHandlingParams {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
}

export function useLeaveAttachmentHandling({
  formData,
  setFormData,
}: AttachmentHandlingParams) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || []);
    if (newFiles.length > 0) {
      setFormData((prev) => {
        const existing = prev.attachment_files || (prev.attachment_file ? [prev.attachment_file] : []);
        const combined = [...existing, ...newFiles];
        return {
          ...prev,
          attachment_files: combined,
          attachment_file: combined[0] || null,
        };
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const newFiles = Array.from(e.dataTransfer.files || []);
    if (newFiles.length > 0) {
      setFormData((prev) => {
        const existing = prev.attachment_files || (prev.attachment_file ? [prev.attachment_file] : []);
        const combined = [...existing, ...newFiles];
        return {
          ...prev,
          attachment_files: combined,
          attachment_file: combined[0] || null,
        };
      });
    }
  };

  const handleRemoveAttachment = (index?: number) => {
    setFormData((prev) => {
      const existing = prev.attachment_files || (prev.attachment_file ? [prev.attachment_file] : []);
      if (typeof index === "number") {
        const updated = existing.filter((_, i) => i !== index);
        return {
          ...prev,
          attachment_files: updated,
          attachment_file: updated[0] || null,
          attachment_url: updated.length === 0 ? null : prev.attachment_url,
        };
      }
      return {
        ...prev,
        attachment_file: null,
        attachment_files: [],
        attachment_url: null,
      };
    });
  };

  return {
    isDragOver,
    setIsDragOver,
    fileInputRef,
    handleFileChange,
    handleFileDrop,
    handleRemoveAttachment,
  };
}
