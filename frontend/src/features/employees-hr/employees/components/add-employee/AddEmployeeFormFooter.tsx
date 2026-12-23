import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface AddEmployeeFormFooterProps {
  submitting: boolean;
  loading?: boolean;
  onClose: () => void;
  lastSavedAt?: Date | null;
  onClearDraft?: () => void;
  isEdit?: boolean;
}

export const AddEmployeeFormFooter = memo(function AddEmployeeFormFooter({
  submitting,
  loading = false,
  onClose,
  lastSavedAt,
  onClearDraft,
  isEdit = false,
}: AddEmployeeFormFooterProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-border">
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary text-primary-foreground text-xs font-medium shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
        >
          {submitting ? (
            <>
              <i className="ri-loader-4-line animate-spin text-sm" />
              <span>{$ui("Saving Employee...")}</span>
            </>
          ) : (
            <>
              <i className="ri-save-line text-sm" />
              <span>{isEdit ? $ui("Update Employee") : $ui("Create Employee")}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-input bg-muted hover:bg-slate-200 text-foreground text-xs font-medium transition-colors cursor-pointer"
        >
          <i className="ri-close-line text-sm" />
          <span>{$ui("Discard")}</span>
        </button>
      </div>

      {lastSavedAt && onClearDraft && (
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1 text-emerald-600 font-medium">
            <i className="ri-check-double-line text-xs" />
            <span>{$ui("Draft auto-saved")}</span>
          </span>
          <button
            type="button"
            onClick={onClearDraft}
            className="text-muted-foreground hover:text-rose-600 underline cursor-pointer transition-colors"
          >{$ui("Clear draft")}</button>
        </div>
      )}
    </div>
  );
});
