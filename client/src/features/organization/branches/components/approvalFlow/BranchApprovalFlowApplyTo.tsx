import { memo } from "react";
import type { BranchApprovalFlowApplyToProps } from "./types";

export const BranchApprovalFlowApplyTo = memo(function BranchApprovalFlowApplyTo({
  branchName,
}: BranchApprovalFlowApplyToProps) {
  return (
    <div className="p-3 bg-slate-50/80 dark:bg-slate-800/60 border border-t-0 border-slate-200 dark:border-slate-700 rounded-b flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
      <span className="font-bold text-slate-800 dark:text-slate-100">Apply To:</span>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-slate-700 dark:text-slate-200">Site</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10.5px]">
          {branchName || "All"}
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-slate-700 dark:text-slate-200">Department</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10.5px]">
          All
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-slate-700 dark:text-slate-200">Position</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10.5px]">
          All
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-bold text-slate-700 dark:text-slate-200">Employee Type</span>
        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10.5px]">
          All
        </span>
      </div>
    </div>
  );
});
