import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { OnboardingRequest, OnboardingDoc } from "../../types";
import { initials, getOverallProgress } from "../../onboardingUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface OnboardingKanbanCardProps {
  request: OnboardingRequest;
  documents: OnboardingDoc[];
  onSelectRequest: (id: string) => void;
  onAdvanceStage: (req: OnboardingRequest) => void;
  onCompleteOnboarding: (req: OnboardingRequest) => void;
}

export const OnboardingKanbanCard = memo(function OnboardingKanbanCard({
  request,
  documents,
  onSelectRequest,
  onAdvanceStage,
  onCompleteOnboarding,
}: OnboardingKanbanCardProps) {
  const $ui = useAppUiText();
  const emp = request.employees;
  const fullName = emp ? formatKhmerFullName(emp) : "Unknown Staff";
  const overallProgress = getOverallProgress(request, documents);

  return (
    <div
      onClick={() => onSelectRequest(request.id)}
      className="p-4 bg-white rounded-2xl border border-border shadow-2xs hover:shadow-md transition-all cursor-pointer space-y-3 group"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary font-black text-xs flex items-center justify-center shrink-0">
            {$ui(initials(emp?.first_name, emp?.last_name))}
          </div>
          <div className="min-w-0">
            <h4 className="font-extrabold text-xs text-foreground truncate group-hover:text-primary">
              {fullName}
            </h4>
            <p className="text-[10px] text-muted-foreground truncate">{emp?.role || $ui("Staff")}</p>
          </div>
        </div>
        <span className="text-[10px] font-black text-foreground bg-muted px-1.5 py-0.5 rounded">
          {overallProgress}%
        </span>
      </div>

      {/* Progress Line */}
      <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${
            request.status === "completed" ? "bg-emerald-500" : "bg-primary"
          }`}
          style={{ width: `${overallProgress}%` }}
        />
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-gray-50 text-[10px] text-muted-foreground">
        <span className="truncate">{emp?.department || $ui("General")}</span>

        {request.stage === "complete" ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCompleteOnboarding(request);
            }}
            className="text-emerald-600 font-bold hover:underline"
          >{$ui("Graduate &radic;")}</button>
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAdvanceStage(request);
            }}
            className="text-primary font-bold hover:underline flex items-center gap-0.5"
          >
            <span>{$ui("Next")}</span>
            <i className="ri-arrow-right-s-line" />
          </button>
        )}
      </div>
    </div>
  );
});
