import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  if (step === 1) {
    return (
      <div className="md:hidden pt-1.5 flex items-center gap-2 w-full">
        <button
          type="button"
          onClick={onBack}
          className="flex-1 py-2 bg-white border border-border text-foreground font-bold text-xs rounded-xl shadow-2xs hover:bg-accent text-center transition-all cursor-pointer"
        >{$ui("Cancel")}</button>
        <button
          type="button"
          onClick={onNext}
          className="flex-1 py-2 bg-primary hover:bg-primary/90 active:scale-[0.99] text-primary-foreground font-bold text-xs rounded-xl shadow-sm shadow-[#253C7D]/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <i className="ri-send-plane-fill text-xs" />
          <span>{$ui("Next")}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="md:hidden pt-1.5 flex items-center gap-2 w-full">
      <button
        type="button"
        onClick={onBack}
        className="flex-1 py-2 bg-white border border-border text-foreground font-bold text-xs rounded-xl shadow-2xs hover:bg-accent text-center transition-all cursor-pointer"
      >{$ui("Cancel")}</button>
      <button
        type="submit"
        disabled={submitting}
        className="flex-[1.4] py-2 bg-primary hover:bg-primary/90 active:scale-[0.99] text-primary-foreground font-bold text-xs rounded-xl shadow-sm shadow-[#253C7D]/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
      >
        <i className="ri-send-plane-fill text-xs" />
        <span className="truncate">
          {submitting
            ? $ui("Saving...")
            : formMode === "direct_create"
            ? $ui("Save Leave")
            : $ui("Submit Leave Request")}
        </span>
      </button>
    </div>
  );
}
