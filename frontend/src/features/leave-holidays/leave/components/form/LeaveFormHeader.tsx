import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface LeaveFormHeaderProps {
  onBack: () => void;
  isSuperAdmin: boolean;
  formMode?: "self" | "for_employee" | "direct_create";
}

export function LeaveFormHeader({ onBack, formMode = "self" }: LeaveFormHeaderProps) {
  const $ui = useAppUiText();
  const title =
    formMode === "direct_create"
      ? "Create Leave"
      : formMode === "for_employee"
      ? "Submit Leave Request for Member"
      : "Submit Leave Request";

  return (
    <div className="flex items-center justify-between pb-3 mb-2 border-b border-border">
      <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
        {title}
      </h1>

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
      >
        <i className="ri-arrow-left-line text-sm" />
        <span>{$ui("Back")}</span>
      </button>
    </div>
  );
}
