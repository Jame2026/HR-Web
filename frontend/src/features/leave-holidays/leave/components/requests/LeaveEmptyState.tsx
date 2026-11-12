import { memo } from "react";
import type { LeaveRequestScope } from "../../types/scope";

interface LeaveEmptyStateProps {
  activeScope?: LeaveRequestScope;
  onRequestLeave: () => void;
}

export const LeaveEmptyState = memo(function LeaveEmptyState({
  activeScope,
  onRequestLeave,
}: LeaveEmptyStateProps) {
  const isToReview = activeScope === "to_review";
  const isMyRequests = activeScope === "my_requests";

  const title = isToReview
    ? "No Requests Awaiting Review"
    : isMyRequests
    ? "No Personal Leave Requests"
    : "No Leave Requests Found";

  const description = isToReview
    ? "You're all caught up! There are no leave requests currently pending your approval or endorsement."
    : isMyRequests
    ? "You haven't submitted any leave requests yet. Click below to request time off."
    : "No leave requests match your search criteria or selected filters.";

  return (
    <div className="text-center py-20 px-4">
      <div className="w-14 h-14 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
        <i className={isToReview ? "ri-checkbox-circle-line text-emerald-500" : "ri-file-list-3-line"} />
      </div>
      <h3 className="text-base font-bold text-gray-900">{title}</h3>
      <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">{description}</p>
      {!isToReview && (
        <button
          type="button"
          onClick={onRequestLeave}
          className="mt-4 px-4 py-2 bg-[#253C7D] text-white text-xs font-bold rounded-xl shadow-xs hover:bg-[#1E3064] transition-all cursor-pointer"
        >
          + Submit Leave Request
        </button>
      )}
    </div>
  );
});
