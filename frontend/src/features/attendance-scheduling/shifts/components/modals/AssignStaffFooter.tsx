import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface AssignStaffFooterProps {
  assignEmployeeIds: string[];
  remainingSpots: number;
  submitting: boolean;
  onClose: () => void;
  onAssign: (e: React.FormEvent) => Promise<void>;
}

export const AssignStaffFooter = memo(function AssignStaffFooter({
  assignEmployeeIds,
  remainingSpots,
  submitting,
  onClose,
  onAssign,
}: AssignStaffFooterProps) {
  const $ui = useAppUiText();
  if (remainingSpots <= 0) return null;

  return (
    <div className="p-4 bg-muted border-t border-border flex items-center justify-between gap-3 shrink-0">
      <div className="text-xs text-muted-foreground">
        {assignEmployeeIds.length === 0 ? (
          <span>{$ui("Click on staff cards above to select")}</span>
        ) : assignEmployeeIds.length === remainingSpots ? (
          <span className="text-emerald-600 font-bold flex items-center gap-1">
            <i className="ri-checkbox-circle-fill text-sm" />{$ui("All available spots filled")}</span>
        ) : (
          <span>{remainingSpots - assignEmployeeIds.length}{" "}{$ui("more spot(s) can be selected")}</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 border border-border bg-white text-foreground text-xs font-bold rounded-xl hover:bg-accent transition-colors cursor-pointer"
        >{$ui("Cancel")}</button>
        <button
          type="button"
          onClick={onAssign}
          disabled={submitting || assignEmployeeIds.length === 0 || assignEmployeeIds.length > remainingSpots}
          className="px-5 py-2.5 bg-primary hover:bg-[#1E293B] text-primary-foreground text-xs font-bold rounded-xl shadow-xs disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1.5"
        >
          {submitting ? (
            <><i className="ri-loader-4-line animate-spin" /><span>{$ui("Assigning...")}</span></>
          ) : (
            <><i className="ri-user-add-line" /><span>{$ui("Assign")}{" "}{assignEmployeeIds.length > 0 ? $ui("({{value0}} Staff)", { value0: (assignEmployeeIds.length) }) : $ui("Staff")}</span></>
          )}
        </button>
      </div>
    </div>
  );
});
