import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { Button } from "@/shared/components/ui/button";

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
      <div className="flex w-full items-center gap-3 border-t border-border pt-3 md:hidden">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700">
          <span>{$ui("Cancel")}</span>
        </Button>
        <Button type="button" onClick={onNext} className="flex-1">
          <i className="ri-arrow-right-s-line text-base" />
          <span>{$ui("Next")}</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full items-center gap-3 border-t border-border pt-3 md:hidden">
      <Button type="button" variant="outline" onClick={onBack} className="flex-1 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700">
        <span>{$ui("Cancel")}</span>
      </Button>
      <Button type="submit" disabled={submitting} className="flex-[1.4]">
        <i className="ri-save-line text-base" />
        <span className="truncate">
          {submitting
            ? $ui("Saving...")
            : formMode === "direct_create"
            ? $ui("Save Leave")
            : $ui("Submit Leave Request")}
        </span>
      </Button>
    </div>
  );
}
