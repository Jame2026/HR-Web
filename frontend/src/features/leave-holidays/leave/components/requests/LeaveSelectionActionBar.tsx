import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface LeaveSelectionActionBarProps {
  selectedCount: number;
  canApproveLeave: boolean;
  onBulkApprove?: () => void;
  onBulkDelete?: () => void;
  onClear: () => void;
}

export const LeaveSelectionActionBar = memo(function LeaveSelectionActionBar({
  selectedCount,
  canApproveLeave,
  onBulkApprove,
  onBulkDelete,
  onClear,
}: LeaveSelectionActionBarProps) {
  const $ui = useAppUiText();
  if (selectedCount === 0) return null;

  return (
    <div className="bg-primary rounded-2xl px-6 py-3.5 flex items-center justify-between shadow-lg shadow-[#253C7D]/20 animate-in fade-in slide-in-from-top-2 duration-150">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
          <i className="ri-checkbox-line text-white" />
        </div>
        <span className="text-white text-xs font-semibold">
          {selectedCount}{" "}{$ui("leave request")}{selectedCount === 1 ? "" : "s"}{$ui("selected")}</span>
      </div>
      <div className="flex items-center gap-2">
        {canApproveLeave && onBulkApprove && (
          <button
            type="button"
            onClick={onBulkApprove}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 active:scale-[0.98] transition-all cursor-pointer"
          >
            <i className="ri-checkbox-circle-line" />{$ui("Approve Selected")}</button>
        )}
        {onBulkDelete && (
          <button
            type="button"
            onClick={onBulkDelete}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-500 text-white rounded-xl text-xs font-semibold hover:bg-rose-600 active:scale-[0.98] transition-all cursor-pointer shadow-xs"
          >
            <i className="ri-delete-bin-line" />{$ui("Delete Selected")}</button>
        )}
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/20 text-white rounded-xl text-xs font-medium hover:bg-white/30 active:scale-[0.98] transition-all cursor-pointer"
        >{$ui("Clear")}</button>
      </div>
    </div>
  );
});
