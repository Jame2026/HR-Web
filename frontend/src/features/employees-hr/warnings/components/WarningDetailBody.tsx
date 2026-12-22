import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { DisciplinaryRecord } from "../types";
import { formatDateDMY, formatMultilinePreview } from "../utils/formatters";
import { WarningDetailEmployeeCard } from "./WarningDetailEmployeeCard";
import { WarningFileViewerModal } from "./WarningFileViewerModal";

interface WarningDetailBodyProps {
  record: DisciplinaryRecord;
}

export const WarningDetailBody = memo(function WarningDetailBody({ record }: WarningDetailBodyProps) {
  const $ui = useAppUiText();
  const [viewerOpen, setViewerOpen] = useState(false);
  const warningType = record.warning_type || record.type || "First Written";
  const formattedDate = formatDateDMY(record.warning_date || record.incident_date);

  const violationText = formatMultilinePreview(record.description);
  const actionText = formatMultilinePreview(record.action_to_take || record.action_taken);
  const promiseText = formatMultilinePreview(record.employee_promise);
  const cleanRemark = (record.remark || record.notes || "").replace(/\[VOIDED\]/gi, "").trim();

  const fileName = record.document_name || "Attachment Document";
  const fileExt = (fileName.split(".").pop() || record.document_url?.split("?")[0].split(".").pop() || "FILE").toUpperCase();
  const isPdf = fileExt === "PDF";
  const isImage = ["JPG", "JPEG", "PNG", "WEBP", "GIF", "BMP", "SVG"].includes(fileExt);
  const fileIconClass = isPdf
    ? "bg-rose-50 text-rose-600 border-rose-100"
    : isImage
      ? "bg-emerald-50 text-emerald-600 border-emerald-100"
      : "bg-muted text-muted-foreground border-border";
  const fileIcon = isPdf ? "ri-file-pdf-2-line" : isImage ? "ri-image-line" : "ri-file-text-line";
  const fileLabel = isImage ? "IMG" : fileExt;
  const fileLabelClass = isPdf ? "text-rose-600" : isImage ? "text-emerald-600" : "text-muted-foreground";

  return (
    <div className="overflow-y-auto overflow-x-hidden p-6 space-y-7 flex-1 text-xs font-sans min-h-0 bg-white">
      {/* 1. EMPLOYEE INFO */}
      <div>
        <h3 className="text-xs font-bold text-sky-600 uppercase tracking-wider">{$ui("EMPLOYEE INFO")}</h3>
        <div className="border-b border-border mt-1.5 mb-4" />
        <WarningDetailEmployeeCard record={record} />
      </div>

      {/* 2. WARNING INFO */}
      <div>
        <h3 className="text-xs font-bold text-sky-600 uppercase tracking-wider">{$ui("WARNING INFO")}</h3>
        <div className="border-b border-border mt-1.5 mb-4" />

        <div className="space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Warning Type")}</span>
            <span className="text-foreground font-normal flex-1">{warningType}</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Alert Day After Warning(day)")}</span>
            <span className="text-foreground font-normal flex-1">7</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Stop Alert After Alert Day(day)")}</span>
            <span className="text-foreground font-normal flex-1">3</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Warning Date")}</span>
            <span className="text-foreground font-normal flex-1">{formattedDate}</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Description of Violation")}</span>
            <span className="text-foreground font-normal flex-1 font-sans leading-relaxed whitespace-pre-line">
              {$ui(violationText)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Action to Be Taken")}</span>
            <span className="text-foreground font-normal flex-1 font-sans leading-relaxed whitespace-pre-line">
              {$ui(actionText)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Employee Promise")}</span>
            <span className="text-foreground font-normal flex-1 font-sans leading-relaxed whitespace-pre-line">
              {$ui(promiseText)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Remark")}</span>
            <span className="text-foreground font-normal flex-1 font-sans leading-relaxed whitespace-pre-line">
              {cleanRemark || ""}
            </span>
          </div>
        </div>
      </div>

      {/* 3. ATTACHMENT INFO */}
      <div>
        <h3 className="text-xs font-bold text-sky-600 uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h3>
        <div className="border-b border-border mt-1.5 mb-4" />

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-base font-semibold text-foreground sm:px-5">
            <i className="ri-attachment-2 text-primary text-lg" aria-hidden="true" />
            <span>{$ui("Attachments")}</span>
          </div>

          <div>
            {record.document_url ? (
              <div className="flex items-center justify-between gap-4 bg-muted/20 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => setViewerOpen(true)}
                  title={$ui("Click to preview document")}
                  className="group flex min-w-0 items-center gap-3.5 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${fileIconClass}`}>
                    <i className={`${fileIcon} text-lg`} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground group-hover:text-sky-700 group-hover:underline transition-colors" title={fileName}>
                      {fileName}
                    </p>
                    <p className={`text-xs font-semibold uppercase ${fileLabelClass}`}>
                      {fileLabel}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setViewerOpen(true)}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
                >
                  <i className="ri-external-link-line text-sm" aria-hidden="true" />
                  <span>{$ui("View")}</span>
                </button>
              </div>
            ) : (
              <div className="bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
                {$ui("No file attached")}
              </div>
            )}
          </div>
        </div>
      </div>

      {viewerOpen && record.document_url && (
        <WarningFileViewerModal
          url={record.document_url}
          fileName={record.document_name || "Attachment Document"}
          onClose={() => setViewerOpen(false)}
        />
      )}
    </div>
  );
});
