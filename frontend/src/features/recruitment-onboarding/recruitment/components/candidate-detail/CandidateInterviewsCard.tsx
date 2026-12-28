import { StarIcon } from "@heroicons/react/24/solid";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate, Interview } from "../../types";
import { formatScheduleDateTime } from "../../hireUtils";
import { isUserInvitedToInterview } from "../../utils/interviewPanelHelper";

interface CandidateInterviewsCardProps {
  interviews: Interview[];
  avgScore: number;
  onOpenFeedbackModal: (iv: Interview) => void;
  candidate?: Candidate | null;
  myEmployeeId?: string | null;
  actorName?: string | null;
  isAdminOrRecruiter?: boolean;
}

export const CandidateInterviewsCard = memo(function CandidateInterviewsCard({
  interviews,
  avgScore,
  onOpenFeedbackModal,
  candidate,
  myEmployeeId,
  actorName,
  isAdminOrRecruiter,
}: CandidateInterviewsCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-sm border border-border p-6 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-sky-100 text-sky-600 flex items-center justify-center text-xs font-bold">
            <i className="ri-calendar-todo-line" />
          </div>
          <h2 className="text-sm font-bold text-foreground">{$ui("Interview History")}</h2>
        </div>
        <div className="text-xs text-muted-foreground font-semibold flex items-center gap-2">
          <span>{interviews.length}{" "}{$ui("Total")}</span>
          <span>|</span>
          <span>{interviews.filter((i) => i.status === "completed").length}{" "}{$ui("Completed")}</span>
          <span>|</span>
          <span className="text-[#172B4D] font-extrabold">{$ui("Avg Score:")}{" "}{$ui(avgScore.toFixed(1))}</span>
        </div>
      </div>

      <div className="space-y-3">
        {interviews.map((iv) => {
          const isCompleted = iv.status === "completed";
          return (
            <div
              key={iv.id}
              className="p-4 bg-muted rounded-sm border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-black uppercase ${
                      isCompleted ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {iv.status}
                  </span>
                  <span className="text-xs font-bold text-foreground capitalize">
                    {iv.type}{$ui("Interview")}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground font-medium">
                  <span className="flex items-center gap-1">
                    <i className="ri-calendar-line text-muted-foreground" /> {formatScheduleDateTime(iv.scheduled_at)}
                  </span>
                  <span className="flex items-center gap-1">
                    <i className="ri-time-line text-muted-foreground" /> {iv.duration_minutes || 60}{$ui("mins")}</span>
                  {iv.employees && (
                    <span className="flex items-center gap-1">
                      <i className="ri-user-line text-muted-foreground" /> {iv.employees.first_name}{" "}
                      {iv.employees.last_name}
                    </span>
                  )}
                </div>
                {iv.notes && <p className="text-xs text-foreground italic">{$ui("Notes:")}{" "}{iv.notes}</p>}
              </div>
              <div className="flex items-center gap-2 self-end sm:self-center">
                {iv.score > 0 && (
                  <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-sm border border-emerald-200 inline-flex items-center gap-1">
                    <StarIcon className="size-4 shrink-0" aria-hidden="true" />{iv.score}/5
                  </span>
                )}
                {(() => {
                  const canFeedback = isUserInvitedToInterview({
                    interview: iv,
                    candidate,
                    myEmployeeId,
                    actorName,
                    isAdminOrRecruiter,
                  });

                  if (!canFeedback) {
                    return (
                      <span
                        className="px-2.5 py-1 text-xs font-medium text-muted-foreground bg-muted rounded-sm border border-border flex items-center gap-1.5 cursor-not-allowed select-none"
                        title={$ui("Only invited interviewers for this candidate can record feedback")}
                      >
                        <i className="ri-lock-line text-xs" />{$ui("Not Invited")}</span>
                    );
                  }

                  return (
                    <button
                      onClick={() => onOpenFeedbackModal(iv)}
                      className="px-3 py-1.5 bg-white hover:bg-accent text-foreground border border-border text-xs font-bold rounded-sm shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <i className="ri-edit-line text-xs" /> {isCompleted ? $ui("Edit Feedback") : $ui("Record Score")}
                    </button>
                  );
                })()}
              </div>
            </div>
          );
        })}

        {interviews.length === 0 && (
          <div className="py-8 text-center border-2 border-dashed border-border rounded-sm text-xs text-muted-foreground">{$ui("No interview sessions scheduled yet.")}</div>
        )}
      </div>
    </div>
  );
});
