import React from "react";

interface LeaveFormHeaderProps {
  onBack: () => void;
  isSuperAdmin: boolean;
  formMode?: "self" | "for_employee" | "direct_create";
}

export function LeaveFormHeader({ onBack, formMode = "self" }: LeaveFormHeaderProps) {
  const title =
    formMode === "direct_create"
      ? "Create Leave"
      : formMode === "for_employee"
      ? "Submit Leave Request for Member"
      : "Submit Leave Request";

  return (
    <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100 dark:border-slate-800">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white tracking-tight">
        {title}
      </h1>

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
      >
        <i className="ri-arrow-left-line text-sm" />
        <span>Back</span>
      </button>
    </div>
  );
}
