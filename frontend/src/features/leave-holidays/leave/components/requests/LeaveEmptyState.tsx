import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface LeaveEmptyStateProps {
  onRequestLeave: () => void;
}

export const LeaveEmptyState = memo(function LeaveEmptyState({
  onRequestLeave,
}: LeaveEmptyStateProps) {
  const $ui = useAppUiText();

  return (
    <div className="text-center py-20 px-4">
      <div className="w-14 h-14 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
        <i className="ri-file-list-3-line" />
      </div>
      <h3 className="text-base font-bold text-foreground">{$ui("No Leave Requests Found")}</h3>
      <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
        {$ui("No leave requests match your search criteria or selected filters.")}
      </p>
      <button
        type="button"
        onClick={onRequestLeave}
        className="mt-4 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs hover:bg-primary transition-all cursor-pointer"
      >{$ui("+ Create Leave Request")}</button>
    </div>
  );
});
