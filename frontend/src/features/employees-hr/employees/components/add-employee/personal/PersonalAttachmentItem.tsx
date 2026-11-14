import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeePersonalAttachment } from "../../../types";

interface PersonalAttachmentItemProps {
  fileItem: EmployeePersonalAttachment | string;
  idx: number;
  onRemove: (idx: number) => void;
}

export const PersonalAttachmentItem = memo(function PersonalAttachmentItem({
  fileItem,
  idx,
  onRemove,
}: PersonalAttachmentItemProps) {
  const $ui = useAppUiText();
  const isObj = typeof fileItem === "object" && fileItem !== null;
  const name = isObj ? fileItem.name : String(fileItem);
  const url = isObj ? fileItem.url : "";
  const size = isObj ? fileItem.size : undefined;
  const isS3Url = url.includes("amazonaws.com") || url.includes("s3") || url.startsWith("http");

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-muted border border-border text-xs text-foreground hover:border-input hover:bg-white transition-all shadow-2xs group">
      <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-3">
        <div className="w-8 h-8 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0 border border-blue-100">
          {name.toLowerCase().endsWith(".pdf") ? (
            <i className="ri-file-pdf-line text-base text-rose-500" />
          ) : name.match(/\.(jpg|jpeg|png|webp)$/i) ? (
            <i className="ri-image-line text-base text-emerald-600" />
          ) : (
            <i className="ri-file-text-line text-base text-primary" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-foreground text-xs leading-tight">
            {name}
          </p>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
            {size ? <span>{$ui(formatFileSize(size))}</span> : null}
            {isS3Url && (
              <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200/50">
                <i className="ri-cloud-line text-[10px]" />{$ui("AWS S3")}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 text-muted-foreground hover:text-primary hover:bg-blue-50 rounded-lg transition-colors inline-flex items-center"
            title={$ui("Open / Download Document from AWS S3")}
          >
            <i className="ri-external-link-line text-sm" />
          </a>
        )}
        <button
          type="button"
          onClick={() => onRemove(idx)}
          className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
          title={$ui("Remove Attachment")}
        >
          <i className="ri-delete-bin-line text-sm" />
        </button>
      </div>
    </div>
  );
});
