import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { DisciplinaryRecord } from "../types";
import { WarningDetailBody } from "./WarningDetailBody";
import { formatDateDMY } from "../utils/formatters";

interface WarningDetailModalProps {
  record: DisciplinaryRecord | null;
  onClose: () => void;
  onDelete?: (record: DisciplinaryRecord) => void;
}

export const WarningDetailModal = memo(function WarningDetailModal({
  record,
  onClose,
}: WarningDetailModalProps) {
  const $ui = useAppUiText();

  if (!record) return null;

  const formattedDate = formatDateDMY(record.warning_date || record.incident_date);

  return (
    <div className="min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
              {$ui("Employee Warning Detail")}
            </h1>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">
              {$ui("Issued on")} {formattedDate} • {$ui("Recorded by")} {record.created_by || $ui("HR Admin")}
            </p>
          </div>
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
        <WarningDetailBody record={record} />
      </div>
    </div>
  );
});
