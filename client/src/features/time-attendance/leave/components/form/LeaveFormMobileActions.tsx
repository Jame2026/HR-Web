import React from "react";

interface LeaveFormMobileActionsProps {
  step: 1 | 2;
  submitting?: boolean;
  formMode?: "self" | "for_employee" | "direct_create";
  onBack: () => void;
  onNext?: () => void;
}

export function LeaveFormMobileActions({
  step,
  submitting = false,
  formMode = "self",
  onBack,
  onNext,
}: LeaveFormMobileActionsProps) {
  if (step === 1) {
    return (
      <div className="md:hidden pt-1.5 flex items-center gap-2 w-full">
        <button
          type="button"
          onClick={onBack}
          className="flex-1 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl shadow-2xs hover:bg-slate-50 text-center transition-all cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onNext}
          className="flex-1 py-2 bg-[#253C7D] hover:bg-[#1e3064] active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-sm shadow-[#253C7D]/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <i className="ri-send-plane-fill text-xs" />
          <span>Next</span>
        </button>
      </div>
    );
  }

  return (
    <div className="md:hidden pt-1.5 flex items-center gap-2 w-full">
      <button
        type="button"
        onClick={onBack}
        className="flex-1 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl shadow-2xs hover:bg-slate-50 text-center transition-all cursor-pointer"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={submitting}
        className="flex-[1.4] py-2 bg-[#253C7D] hover:bg-[#1e3064] active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-sm shadow-[#253C7D]/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
      >
        <i className="ri-send-plane-fill text-xs" />
        <span className="truncate">
          {submitting
            ? "Saving..."
            : formMode === "direct_create"
            ? "Save Leave"
            : "Submit Leave Request"}
        </span>
      </button>
    </div>
  );
}
