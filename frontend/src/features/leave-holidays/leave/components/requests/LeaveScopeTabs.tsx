import { memo } from "react";
import type { LeaveRequestScope, LeaveScopeCount } from "../../types/scope";

interface LeaveScopeTabsProps {
  activeScope: LeaveRequestScope;
  onSelectScope: (scope: LeaveRequestScope) => void;
  counts: LeaveScopeCount;
  canViewOtherRequests: boolean;
  canReviewAnyRequest: boolean;
}

export const LeaveScopeTabs = memo(function LeaveScopeTabs({
  activeScope,
  onSelectScope,
  counts,
  canViewOtherRequests,
  canReviewAnyRequest,
}: LeaveScopeTabsProps) {
  // If user can only see their own requests and has no reviewer duties, don't clutter with scope tabs
  if (!canViewOtherRequests && !canReviewAnyRequest) {
    return null;
  }

  const tabs: {
    key: LeaveRequestScope;
    label: string;
    icon: string;
    count: number;
    highlight?: boolean;
  }[] = [
    {
      key: "my_requests",
      label: "My Requests",
      icon: "ri-user-3-line",
      count: counts.myCount,
    },
    ...(canReviewAnyRequest
      ? [
          {
            key: "to_review" as const,
            label: "To Review",
            icon: "ri-checkbox-circle-line",
            count: counts.toReviewCount,
            highlight: counts.toReviewCount > 0,
          },
        ]
      : []),
    ...(canViewOtherRequests
      ? [
          {
            key: "team_requests" as const,
            label: "All Team Requests",
            icon: "ri-team-line",
            count: counts.teamCount,
          },
        ]
      : []),
  ];

  return (
    <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar shadow-2xs border border-slate-200/60">
      {tabs.map((tab) => {
        const isActive = activeScope === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelectScope(tab.key)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              isActive
                ? "bg-white text-[#253C7D] shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
            }`}
          >
            <i className={`${tab.icon} text-sm ${isActive ? "text-[#253C7D]" : "text-slate-400"}`} />
            <span>{tab.label}</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold transition-colors ${
                tab.highlight
                  ? "bg-amber-100 text-amber-700 animate-pulse"
                  : isActive
                  ? "bg-[#253C7D]/10 text-[#253C7D]"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
});
