import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useRef, useState } from "react";
import type { Employee, EmployeeNssfInfo } from "../../types";
import { uploadMultipleFilesToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";

interface NssfAttachmentSectionProps {
  employee: Employee;
  nssf: EmployeeNssfInfo;
  onUpdateAttachments: (attachments: any[]) => void;
}

export const NssfAttachmentSection: React.FC<NssfAttachmentSectionProps> = ({
  employee,
  nssf,
  onUpdateAttachments,
}) => {
  const $ui = useAppUiText();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const attachments: any[] = (nssf as any).attachments || [];

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setUploading(true);
    try {
      const uploaded = await uploadMultipleFilesToS3(Array.from(files), { purpose: "employee-profile", ownerId: employee.id });
      const newItems = uploaded.map((item) => ({
        name: item.name,
        url: item.url,
        size: item.size,
        type: item.type,
        uploaded_at: new Date().toISOString(),
      }));

      const updated = [...attachments, ...newItems];
      const updatedNssf = { ...nssf, attachments: updated };
      const hiringInfo = {
        ...((employee as any).hiring_info || {}),
        nssf_info: updatedNssf,
      };

      await updateEmployee(employee.id, { hiring_info: hiringInfo });

      onUpdateAttachments(updated);
      toast(appUiText("Stored to AWS S3"), appUiText("Uploaded {{value0}} document(s).", { value0: (files.length) }), "success");
    } catch (err: any) {
      toast(appUiText("Upload Failed"), err.message || appUiText("Failed to upload document"), "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemove = async (idx: number) => {
    const updated = attachments.filter((_, i) => i !== idx);
    const updatedNssf = { ...nssf, attachments: updated };
    const hiringInfo = {
      ...((employee as any).hiring_info || {}),
      nssf_info: updatedNssf,
    };

    await updateEmployee(employee.id, { hiring_info: hiringInfo });

    onUpdateAttachments(updated);
    toast(appUiText("Attachment Removed"), appUiText("Document removed from NSSF records."), "info");
  };

  return (
    <div className="pt-5 border-t border-border space-y-3">
      <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h3>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-y-3 text-xs items-start">
        <div className="md:col-span-3 text-muted-foreground font-medium pt-1">{$ui("Attachment")}</div>

        <div className="md:col-span-9 space-y-3">
          {/* Dropzone with AWS S3 integration */}
          <div
            onClick={() => !uploading && fileInputRef.current?.click()}
            className="border border-dashed border-input hover:border-primary rounded-lg p-3 text-center cursor-pointer bg-muted hover:bg-accent transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <span className="text-xs text-foreground">
              {uploading ? (
                <span className="text-primary font-bold animate-pulse">{$ui("Uploading to AWS S3...")}</span>
              ) : (
                <>
                  <i className="ri-upload-cloud-line text-muted-foreground mr-1.5" />{$ui("Drop file here or")}{" "}
                  <span className="text-blue-600 underline font-semibold">{$ui("Browse")}</span>
                </>
              )}
            </span>
          </div>

          {/* Uploaded File List matching user screenshot */}
          {attachments.length > 0 && (
            <div className="space-y-1.5">
              {attachments.map((file, idx) => (
                <AttachmentRow
                  key={file.url || idx}
                  name={file.name}
                  url={file.url}
                  size={file.size}
                  type={file.type}
                  onRemove={() => handleRemove(idx)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
