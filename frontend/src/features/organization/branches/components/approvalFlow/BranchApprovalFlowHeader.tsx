import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BranchApprovalFlowHeaderProps } from "./types";

export const BranchApprovalFlowHeader = memo(function BranchApprovalFlowHeader({
  branchName,
  canManage,
  onResetDefault,
  onSave,
}: BranchApprovalFlowHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
            <i className="ri-flow-chart text-[#0088cc] text-lg" />{$ui("Approval Flow Configuration")}</h2>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#0088cc]/10 text-[#0088cc] border border-[#0088cc]/20">
            {branchName}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{$ui("Configure multi-level approval steps & approver roles specifically for this Business Unit.")}</p>
      </div>

      {canManage && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetDefault}
            className="px-3 py-1.5 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >{$ui("Reset Default")}</button>
          <button
            type="button"
            onClick={onSave}
            className="px-4 py-1.5 bg-[#0088cc] hover:bg-[#0077b3] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
          >{$ui("Save BU Flow")}</button>
        </div>
      )}
    </div>
  );
});
