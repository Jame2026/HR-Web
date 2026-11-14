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
            <span className="text-foreground font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line">
              {$ui(violationText)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Action to Be Taken")}</span>
            <span className="text-foreground font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line">
              {$ui(actionText)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Employee Promise")}</span>
            <span className="text-foreground font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line">
              {$ui(promiseText)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
            <span className="sm:w-56 text-foreground font-normal shrink-0">{$ui("Remark")}</span>
            <span className="text-foreground font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line">
              {cleanRemark || ""}
            </span>
          </div>
        </div>
      </div>

      {/* 3. ATTACHMENT INFO */}
      <div>
        <h3 className="text-xs font-bold text-sky-600 uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h3>
        <div className="border-b border-border mt-1.5 mb-4" />

        <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
          <span className="sm:w-56 text-foreground font-normal shrink-0 pt-1">{$ui("Attachment")}</span>
          <div className="flex-1 w-full space-y-3">
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <i className="ri-upload-cloud-line" />
              <span>{$ui("Drop file here or")}</span>
              <span className="text-sky-600 hover:underline cursor-pointer">{$ui("Browse")}</span>
            </div>

            {record.document_url ? (
              <div className="w-full">
                <div className="flex items-center justify-between text-xs py-1">
                  <button
                    type="button"
                    onClick={() => setViewerOpen(true)}
                    className="flex items-center gap-2 group cursor-pointer text-left focus:outline-none"
                    title={$ui("Click to preview document")}
                  >
                    <span className="w-6 h-6 border border-slate-800 group-hover:border-sky-600 rounded flex items-center justify-center text-foreground group-hover:text-sky-600 text-xs shrink-0 transition-colors">
                      <i className="ri-image-line text-xs" />
                    </span>
                    <span className="text-foreground group-hover:text-sky-600 underline font-medium truncate max-w-md transition-colors">
                      {record.document_name || $ui("photo_2026-09-12_11-24-47.jpg")}
                    </span>
                  </button>
                  <div className="flex items-center gap-3 text-muted-foreground text-xs">
                    <span>{$ui("184 KB")}</span>
                    <i className="ri-close-line cursor-pointer hover:text-foreground text-sm" />
                  </div>
                </div>
                <div className="w-full h-1 bg-[#22c55e] rounded-full mt-1" />
              </div>
            ) : (
              <div className="w-full">
                <div className="flex items-center justify-between text-xs py-1 text-muted-foreground">
                  <span className="italic">{$ui("No file attached")}</span>
                </div>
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
