import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface LeaveFormActionsProps {
  submitting: boolean;
  isSuperAdmin: boolean;
  formMode?: "self" | "for_employee" | "direct_create";
  onExportSlip?: () => void;
  onBack?: () => void;
}

export function LeaveFormActions({
  submitting,
  isSuperAdmin,
  formMode = "self",
  onBack,
}: LeaveFormActionsProps) {
  const $ui = useAppUiText();
  const isDirectCreate = formMode === "direct_create";

  return (
    <div className="pt-2 flex items-center gap-2.5">
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] active:scale-[0.99] text-white font-bold rounded-lg text-xs shadow-2xs transition-all cursor-pointer disabled:opacity-50"
      >
        {submitting ? (
          <>
            <i className="ri-loader-4-line animate-spin text-sm" />
            <span>{$ui("Saving...")}</span>
          </>
        ) : (
          <>
            <i className="ri-send-plane-fill text-sm" />
            <span>{isDirectCreate ? $ui("Save Leave") : $ui("Submit Leave Request")}</span>
          </>
        )}
      </button>

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-[0.99] text-foreground border border-border font-bold rounded-lg text-xs shadow-2xs transition-all cursor-pointer disabled:opacity-50"
        >
          <i className="ri-close-line text-sm" />
          <span>{$ui("Discard")}</span>
        </button>
      )}
    </div>
  );
}
