import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BranchApprovalFlowApplyToProps } from "./types";

export const BranchApprovalFlowApplyTo = memo(function BranchApprovalFlowApplyTo({
  branchName,
}: BranchApprovalFlowApplyToProps) {
  const $ui = useAppUiText();
  return (
    <div className="p-3 bg-muted border border-t-0 border-border rounded-b flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
      <span className="font-bold text-foreground">{$ui("Apply To:")}</span>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-foreground">{$ui("Site")}</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">
          {branchName || $ui("All")}
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-foreground">{$ui("Department")}</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">{$ui("All")}</span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-foreground">{$ui("Position")}</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">{$ui("All")}</span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-foreground">{$ui("Employee Type")}</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">{$ui("All")}</span>
      </div>
    </div>
  );
});
