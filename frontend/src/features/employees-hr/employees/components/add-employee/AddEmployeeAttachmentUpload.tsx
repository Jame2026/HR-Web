import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useRef, useState, memo } from "react";
import { uploadMultipleFilesToS3 } from "@/lib/s3-storage";
import { useEmployeeUploadOwner } from "./uploadOwnerContext";
import { toast } from "@/components/Toast";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";

export interface EmployeeDocumentItem {
  name: string;
  url: string;
  size?: number;
  type?: string;
  uploaded_at?: string;
  doc_slot_key?: string;
  stage_key?: string;
}

interface AddEmployeeAttachmentUploadProps {
  documents: EmployeeDocumentItem[];
  onChangeDocuments: (docs: EmployeeDocumentItem[]) => void;
}

export const AddEmployeeAttachmentUpload: React.FC<AddEmployeeAttachmentUploadProps> = memo(
  function AddEmployeeAttachmentUpload({ documents, onChangeDocuments }) {
  const $ui = useAppUiText();
  const uploadOwner = useEmployeeUploadOwner();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files ? Array.from(e.target.files) : [];
      if (!files.length) return;

      setUploading(true);
      try {
        const uploaded = await uploadMultipleFilesToS3(files, { purpose: "employee-profile", ownerId: uploadOwner });
        const newDocs: EmployeeDocumentItem[] = uploaded.map((item) => ({
          name: item.name,
          url: item.url,
          size: item.size,
          type: item.type,
          uploaded_at: new Date().toISOString(),
          doc_slot_key: "hiring_info",
          stage_key: "hiring",
        }));

        const updated = [...(documents || []), ...newDocs];
        onChangeDocuments(updated);
        toast(appUiText("Files Uploaded"), appUiText("Successfully attached {{value0}} document(s) to employee record.", { value0: (files.length) }), "success");
      } catch (err) {
        console.error("Employee document upload error:", err);
        toast(appUiText("Upload Failed"), err instanceof Error ? err.message : appUiText("Could not upload file to S3"), "error");
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };

    const handleDeleteDoc = (docUrl: string) => {
      const updated = (documents || []).filter((d) => d.url !== docUrl);
      onChangeDocuments(updated);
      toast(appUiText("Attachment Removed"), appUiText("File removed from record."), "info");
    };

    return (
      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <span className="w-6 h-6 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-xs">
                <i className="ri-attachment-2" />
              </span>
              <span>{$ui("Employment & Hiring Attachments (")}{documents?.length || 0})</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Upload signed offer letters, CVs, National ID scans, certificates, or agreements (AWS S3 Cloud Storage)")}</p>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-primary text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs disabled:opacity-50"
          >
            <i className={uploading ? "ri-loader-4-line animate-spin text-sm" : "ri-upload-cloud-2-line text-sm"} />
            <span>{uploading ? $ui("Uploading...") : $ui("Upload File")}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
            onChange={handleFileChange}
          />
        </div>

        {documents && documents.length > 0 ? (
          <div className="space-y-1.5 pt-1">
            {documents.map((doc, idx) => (
              <AttachmentRow
                key={doc.url || idx}
                name={doc.name}
                url={doc.url}
                size={doc.size}
                type={doc.type}
                removeLabel={$ui("Remove attachment")}
                onRemove={() => handleDeleteDoc(doc.url)}
              />
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-dashed border-border text-center bg-muted">
            <i className="ri-file-upload-line text-2xl text-muted-foreground block mb-1" />
            <p className="text-xs font-semibold text-foreground">{$ui("No documents attached yet")}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Click &ldquo;Upload File&rdquo; to attach candidate resumes, certificates, and ID documents")}</p>
          </div>
        )}
      </div>
    );
  }
);
