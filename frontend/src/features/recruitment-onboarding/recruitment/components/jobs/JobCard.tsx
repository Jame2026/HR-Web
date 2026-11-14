import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Job } from "../../types";

interface JobCardProps {
  job: Job;
  candidateCount: number;
  onEdit: (job: Job) => void;
  onClose: (id: string) => void;
  onReopen: (id: string) => void;
  onDelete: (id: string, title: string) => void;
  onAddCandidate?: (jobId: string) => void;
}

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-muted text-foreground border-border",
};

export const JobCard = memo(function JobCard({
  job,
  candidateCount,
  onEdit,
  onClose,
  onReopen,
  onDelete,
  onAddCandidate,
}: JobCardProps) {
  const $ui = useAppUiText();
  const isActive = job.status === "active";

  return (
    <article
      className={`bg-white rounded-sm border p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group ${
        isActive ? "border-border hover:border-input" : "border-border bg-muted opacity-80"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-sm uppercase tracking-wide border ${STATUS_STYLES[job.status] || STATUS_STYLES.closed}`}
              >
                <span className="w-1.5 h-1.5 rounded-sm bg-current" />
                {job.status}
              </span>
              <span className="text-[11px] font-medium text-muted-foreground truncate">
                {job.branches?.name || $ui("General Headquarters")}
              </span>
            </div>
            <h3 className="font-semibold text-[15px] text-foreground group-hover:text-primary transition-colors line-clamp-1">
              {job.title}
            </h3>
          </div>

          <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-sm shrink-0 tabular-nums">
            {candidateCount}{$ui("applicants")}</span>
        </div>

        <div className="flex items-center gap-x-3 gap-y-1 text-xs text-muted-foreground font-medium mb-3 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <i className="ri-building-line text-muted-foreground" />
            {job.department}
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="ri-map-pin-line text-muted-foreground" />
            {job.location}
          </span>
          <span className="capitalize">{job.type}</span>
        </div>

        {job.description && (
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-3">
            {job.description}
          </p>
        )}

        {(job.salary_min > 0 || job.salary_max > 0) && (
          <div className="px-3 py-2 bg-muted rounded-sm border border-border flex items-center justify-between text-xs mb-3">
            <span className="text-muted-foreground">{$ui("Compensation")}</span>
            <span className="font-semibold text-foreground tabular-nums">
              ${$ui(job.salary_min?.toLocaleString())} – ${$ui(job.salary_max?.toLocaleString())}
            </span>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
        {onAddCandidate ? (
          <button
            onClick={() => onAddCandidate(job.id)}
            className="text-xs font-semibold text-primary hover:bg-primary/10 px-3 py-1.5 rounded-sm transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <i className="ri-user-add-line" />{$ui("Add Candidate")}</button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-1">
          <button
            onClick={() => onEdit(job)}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-sm transition-colors cursor-pointer"
            title={$ui("Edit Posting")}
            aria-label={$ui("Edit posting {{value0}}", { value0: (job.title) })}
          >
            <i className="ri-edit-line text-sm" />
          </button>

          {isActive ? (
            <button
              onClick={() => onClose(job.id)}
              className="p-2 text-muted-foreground hover:text-amber-700 hover:bg-amber-50 rounded-sm transition-colors cursor-pointer"
              title={$ui("Close Posting")}
              aria-label={$ui("Close posting {{value0}}", { value0: (job.title) })}
            >
              <i className="ri-archive-line text-sm" />
            </button>
          ) : (
            <button
              onClick={() => onReopen(job.id)}
              className="p-2 text-muted-foreground hover:text-emerald-700 hover:bg-emerald-50 rounded-sm transition-colors cursor-pointer"
              title={$ui("Reopen Posting")}
              aria-label={$ui("Reopen posting {{value0}}", { value0: (job.title) })}
            >
              <i className="ri-restart-line text-sm" />
            </button>
          )}

          <button
            onClick={() => onDelete(job.id, job.title)}
            className="p-2 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-sm transition-colors cursor-pointer"
            title={$ui("Delete Posting")}
            aria-label={$ui("Delete posting {{value0}}", { value0: (job.title) })}
          >
            <i className="ri-delete-bin-line text-sm" />
          </button>
        </div>
      </div>
    </article>
  );
});
