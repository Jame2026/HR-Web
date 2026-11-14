import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useRef, useState } from "react";
import { updateMissionAttachment } from "../../services/missionService";
import { uploadFileToS3, deleteS3File } from "@/lib/s3-storage";

interface ViewMissionAttachmentInfoProps {
  missionId: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  onAttachmentUpdated?: (url: string | null, name: string | null) => void;
}

export const ViewMissionAttachmentInfo: React.FC<ViewMissionAttachmentInfoProps> = ({
  missionId,
  attachmentUrl: initialUrl,
  attachmentName: initialName,
  onAttachmentUpdated,
}) => {
  const $ui = useAppUiText();
  const [currentUrl, setCurrentUrl] = useState<string | null>(initialUrl || null);
  const [currentName, setCurrentName] = useState<string | null>(initialName || null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const uploaded = await uploadFileToS3(file, "missions/attachments");
      const fileUrl = uploaded.url;
      const fileName = uploaded.name;
      try {
        await updateMissionAttachment(missionId, {
          attachment_url: fileUrl,
          attachment_name: fileName,
        });
      } catch (error) {
        await deleteS3File(uploaded.key).catch((cleanupError) => console.warn("Failed to clean up mission attachment:", cleanupError));
        throw error;
      }

      setCurrentUrl(fileUrl);
      setCurrentName(fileName);
      onAttachmentUpdated?.(fileUrl, fileName);
    } catch (err) {
      console.error("Failed to update attachment:", err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setIsUploading(true);
      await updateMissionAttachment(missionId, {
        attachment_url: "",
        attachment_name: "",
      });
      setCurrentUrl(null);
      setCurrentName(null);
      onAttachmentUpdated?.(null, null);
    } catch (err) {
      console.error("Failed to remove attachment:", err);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-4 pt-4">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-[180px_minmax(0,1fr)] gap-4 items-start text-xs">
        <div className="text-foreground font-normal pt-2">{$ui("Attachment")}</div>

        <div className="space-y-2 min-w-0">
          {currentUrl ? (
            <div className="flex items-center justify-between gap-3 p-3 border border-border rounded-sm bg-muted">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 truncate">
                <i className="ri-file-text-line text-lg text-[#0284c7]" />
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-foreground hover:text-[#0284c7] dark:hover:text-[#38bdf8] underline truncate"
                >
                  {currentName || $ui("Attached Document")}
                </a>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={currentUrl}
                  download={currentName || "attachment"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 text-[11px] font-medium text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded transition-colors"
                >{$ui("Download")}</a>
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={isUploading}
                  className="text-muted-foreground hover:text-rose-500 cursor-pointer p-1"
                  title={$ui("Remove attachment")}
                >
                  <i className="ri-delete-bin-line text-sm" />
                </button>
              </div>
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border border-dashed border-input rounded-sm p-5 text-center flex items-center justify-center gap-2 hover:bg-accent transition-colors cursor-pointer text-muted-foreground"
            >
              <i className="ri-upload-cloud-2-line text-lg text-muted-foreground" />
              <span>{$ui("Drop file here or")}{" "}
                <span className="text-[#0284c7] font-medium underline">{$ui("Browse")}</span>
              </span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
};

