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
            <span>Saving...</span>
          </>
        ) : (
          <>
            <i className="ri-save-line text-sm" />
            <span>{isDirectCreate ? "Save" : isSuperAdmin ? "Save & Approve" : "Submit Leave Request"}</span>
            <i className="ri-arrow-down-s-line text-xs opacity-80" />
          </>
        )}
      </button>

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-[0.99] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold rounded-lg text-xs shadow-2xs transition-all cursor-pointer disabled:opacity-50"
        >
          <i className="ri-close-line text-sm" />
          <span>Discard</span>
        </button>
      )}
    </div>
  );
}
