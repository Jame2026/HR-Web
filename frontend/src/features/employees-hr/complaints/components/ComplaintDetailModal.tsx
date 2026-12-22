import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ComplaintSuggestion, ComplaintStatus } from "../types";
import { ComplaintDetailBody } from "./ComplaintDetailBody";
import { formatDMY } from "@/features/employees-hr/employees/dateUtils";

interface ComplaintDetailModalProps {
  item: ComplaintSuggestion | null;
  onClose: () => void;
  onEdit?: (record: ComplaintSuggestion) => void;
  onDelete?: (id: string) => void;
  onUpdateStatus?: (id: string, status: ComplaintStatus) => void;
  onPreviewAttachment: (url: string, name: string) => void;
}

export const ComplaintDetailModal = memo(function ComplaintDetailModal({
  item,
  onClose,
  onPreviewAttachment,
}: ComplaintDetailModalProps) {
  const $ui = useAppUiText();
  if (!item) return null;

  return (
    <div className="min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            {$ui("Complaint & Suggestion Detail")}
          </h1>
          <p className="text-xs text-muted-foreground font-medium mt-0.5">
            {$ui("Filed on")} {$ui(formatDMY(item.entry_date))} • {$ui("Recorded by")} {item.recorded_by || $ui("HR Admin")}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-accent cursor-pointer shrink-0"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <div className="w-full rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <ComplaintDetailBody item={item} onPreviewAttachment={onPreviewAttachment} />
      </div>
    </div>
  );
});
