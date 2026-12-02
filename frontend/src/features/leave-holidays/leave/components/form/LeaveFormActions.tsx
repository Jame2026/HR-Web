import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { Button } from "@/shared/components/ui/button";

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
    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
      <Button
        type="submit"
        size="lg"
        disabled={submitting}
        className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
      >
        {submitting ? (
          <>
            <i className="ri-loader-4-line animate-spin text-base" />
            <span>{$ui("Saving...")}</span>
          </>
        ) : (
          <>
            <i className="ri-save-line text-base" />
            <span>{isDirectCreate ? $ui("Save Leave") : $ui("Submit Leave Request")}</span>
          </>
        )}
      </Button>

      {onBack && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onBack}
          disabled={submitting}
          className="min-w-[12.5rem] bg-muted px-6 text-sm font-semibold shadow-sm hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
        >
          <i className="ri-close-line text-base" />
          <span>{$ui("Discard")}</span>
        </Button>
      )}
    </div>
  );
}
