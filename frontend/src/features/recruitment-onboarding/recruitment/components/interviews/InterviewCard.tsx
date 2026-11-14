import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Interview } from "../../types";
import { formatScheduleDateTime } from "../../hireUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { CandidateAvatar } from "../ui";

interface InterviewCardProps {
  interview: Interview;
  onOpenFeedback: (interview: Interview) => void;
  onEdit: (interview: Interview) => void;
  onDelete: (id: string) => void;
  canFeedback?: boolean;
}

const STATUS_STYLES: Record<string, string> = {
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  scheduled: "bg-sky-50 text-sky-700 border-sky-200",
};

export const InterviewCard = memo(function InterviewCard({
  interview,
  onOpenFeedback,
  onEdit,
  onDelete,
  canFeedback = true,
}: InterviewCardProps) {
  const $ui = useAppUiText();
  const isCompleted = interview.status === "completed";
  const isScheduled = interview.status === "scheduled";
  const candidateName = interview.candidates?.full_name || "Applicant";

  return (
    <article className="bg-white rounded-sm border border-border p-4 shadow-sm hover:shadow-md hover:border-input transition-all flex flex-col justify-between group">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <CandidateAvatar name={candidateName} size="md" />
            <div className="min-w-0">
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-sm uppercase tracking-wide border ${STATUS_STYLES[interview.status] || "bg-muted text-foreground border-border"}`}
              >
                <span className="w-1.5 h-1.5 rounded-sm bg-current" />
                {interview.status}
              </span>
              <h4 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors mt-1 truncate">
                {candidateName}
              </h4>
              <p className="text-[11px] text-muted-foreground truncate">
                {interview.candidates?.job_postings?.title || $ui("Direct")}
              </p>
            </div>
          </div>

          <span
            className="w-9 h-9 rounded-sm bg-muted text-muted-foreground flex items-center justify-center text-sm shrink-0"
            title={interview.type}
          >
            <i
              className={
                interview.type === "video"
                  ? "ri-video-chat-line"
                  : interview.type === "in-person"
                  ? "ri-user-voice-line"
                  : "ri-phone-line"
              }
            />
          </span>
        </div>

        {/* Schedule & Duration Information */}
        <div className="px-3 py-2.5 bg-muted rounded-sm border border-border text-xs mb-3 space-y-1.5">
          <div className="flex items-center justify-between text-foreground gap-2">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <i className="ri-time-line text-primary" />{$ui("Schedule")}</span>
            <span className="font-semibold text-foreground text-right">
              {$ui(formatScheduleDateTime(interview.scheduled_at))}
            </span>
          </div>

          <div className="flex items-center justify-between text-foreground">
            <span className="text-muted-foreground">{$ui("Duration")}</span>
            <span className="font-medium text-foreground tabular-nums">{interview.duration_minutes || 60}{" "}{$ui("mins")}</span>
          </div>

          {interview.employees && (
            <div className="flex items-center justify-between text-foreground gap-2">
              <span className="text-muted-foreground">{$ui("Interviewer")}</span>
              <span className="font-medium text-foreground text-right">
                {$ui(formatKhmerFullName(interview.employees))}
              </span>
            </div>
          )}
        </div>

        {/* Score and Notes if present */}
        {interview.score > 0 && (
          <div className="flex items-center justify-between px-3 py-2 bg-emerald-50/60 rounded-sm border border-emerald-100 text-xs mb-3">
            <span className="text-emerald-800 font-medium">{$ui("Evaluation score")}</span>
            <span className="font-semibold text-emerald-700 tabular-nums">{interview.score} / 5</span>
          </div>
        )}

        {interview.feedback && (
          <p className="text-[11px] text-foreground bg-muted p-2.5 rounded-sm border border-border line-clamp-2 mb-3 leading-relaxed">
            "{interview.feedback}"
          </p>
        )}
      </div>

      {/* Card Actions */}
      <div className="pt-3 border-t border-border flex items-center justify-between gap-1.5">
        {canFeedback ? (
          <button
            onClick={() => onOpenFeedback(interview)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              isCompleted
                ? "text-foreground hover:bg-accent border border-border"
                : "bg-primary text-primary-foreground hover:bg-primary shadow-sm"
            }`}
          >
            <i className="ri-feedback-line" />
            {isCompleted ? $ui("Edit Feedback") : $ui("Record Feedback")}
          </button>
        ) : (
          <span
            className="px-2.5 py-1.5 text-xs font-medium rounded-sm text-muted-foreground bg-muted border border-border inline-flex items-center gap-1.5 cursor-not-allowed select-none"
            title={$ui("Only invited interviewers for this candidate can record feedback")}
          >
            <i className="ri-lock-line text-xs" />{$ui("Not Invited")}</span>
        )}

        <div className="flex items-center gap-1">
          <button
            onClick={() => onEdit(interview)}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-sm transition-colors cursor-pointer"
            title={$ui("Edit")}
            aria-label={$ui("Edit interview with {{value0}}", { value0: (candidateName) })}
          >
            <i className="ri-edit-line text-sm" />
          </button>
          <button
            onClick={() => onDelete(interview.id)}
            className="p-2 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-sm transition-colors cursor-pointer"
            title={$ui("Delete")}
            aria-label={$ui("Delete interview with {{value0}}", { value0: (candidateName) })}
          >
            <i className="ri-delete-bin-line text-sm" />
          </button>
        </div>
      </div>
    </article>
  );
});
