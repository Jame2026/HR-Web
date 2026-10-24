import { memo } from "react";
import type { BranchApprovalFlowHeaderProps } from "./types";

export const BranchApprovalFlowHeader = memo(function BranchApprovalFlowHeader({
  branchName,
  canManage,
  onResetDefault,
  onSave,
}: BranchApprovalFlowHeaderProps) {
  return (
    <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/40 dark:bg-slate-800/40">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <i className="ri-flow-chart text-[#0088cc] text-lg" />
            Approval Flow Configuration
          </h2>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#0088cc]/10 text-[#0088cc] border border-[#0088cc]/20">
            {branchName}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Configure multi-level approval steps &amp; approver roles specifically for this Business Unit.
        </p>
      </div>

      {canManage && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetDefault}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Reset Default
          </button>
          <button
            type="button"
            onClick={onSave}
            className="px-4 py-1.5 bg-[#0088cc] hover:bg-[#0077b3] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            Save BU Flow
          </button>
        </div>
      )}
    </div>
  );
});
