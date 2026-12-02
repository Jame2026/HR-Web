import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface LeaveFormHeaderProps {
  onBack: () => void;
  isSuperAdmin: boolean;
  formMode?: "self" | "for_employee" | "direct_create";
  titleId?: string;
  title?: string;
}

export function LeaveFormHeader({ onBack, formMode = "self", titleId, title: titleProp }: LeaveFormHeaderProps) {
  const $ui = useAppUiText();
  const title = titleProp ?? (
    formMode === "direct_create"
      ? "Create Leave"
      : formMode === "for_employee"
      ? "Submit Leave Request for Member"
      : "Submit Leave Request"
  );

  return (
    <div className="flex items-center justify-between gap-4 border-b border-border bg-white px-6 py-2.5 sm:px-8">
      <h1 id={titleId} className="min-w-0 text-base font-bold tracking-tight text-foreground sm:text-lg">
        {$ui(title)}
      </h1>

      <button
        type="button"
        onClick={onBack}
        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded border border-input bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
      >
        <i className="ri-arrow-left-s-line text-sm" />
        <span>{$ui("Back")}</span>
      </button>
    </div>
  );
}
