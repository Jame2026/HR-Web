import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface BranchesHeaderProps {
  canManage: boolean;
  activeBranches: number;
  totalEmployees: number;
  onOpenAddModal: () => void;
}

export const BranchesHeader = memo(function BranchesHeader({
  canManage,
  activeBranches,
  totalEmployees,
  onOpenAddModal,
}: BranchesHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
          <span>{$ui("Workspace")}</span>
          <i className="ri-arrow-right-s-line text-xs" />
          <span className="text-primary font-bold">{$ui("Business Unit (BU)")}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">{$ui("Business Unit (BU) Management")}</h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          {activeBranches}{" "}{$ui("active BUs &middot;")}{" "}{$ui(totalEmployees.toLocaleString())}{$ui("total employees")}</p>
      </div>
      {canManage && (
        <button
          onClick={onOpenAddModal}
          className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-[13px] font-semibold hover:bg-[#1E3066] transition-all shadow-md shadow-[#253C7D]/20 whitespace-nowrap cursor-pointer"
        >
          <i className="ri-add-line" />{$ui("Add BU")}</button>
      )}
    </div>
  );
});
