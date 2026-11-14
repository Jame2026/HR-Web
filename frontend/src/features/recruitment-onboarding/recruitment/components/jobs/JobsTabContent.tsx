import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { Job, Candidate } from "../../types";
import { EmptyState } from "../ui";
import { JobCard } from "./JobCard";

interface JobsTabContentProps {
  jobs: Job[];
  candidates: Candidate[];
  viewMode: "grid" | "list";
  onOpenCreateJob: () => void;
  onEditJob: (job: Job) => void;
  onCloseJob: (id: string) => void;
  onReopenJob: (id: string) => void;
  onDeleteJob: (id: string, title: string) => void;
  onAddCandidate?: (jobId: string) => void;
  onClearFilters?: () => void;
  hasFilters?: boolean;
}

export const JobsTabContent = memo(function JobsTabContent({
  jobs,
  candidates,
  viewMode,
  onOpenCreateJob,
  onEditJob,
  onCloseJob,
  onReopenJob,
  onDeleteJob,
  onAddCandidate,
  onClearFilters,
  hasFilters = false,
}: JobsTabContentProps) {
  const $ui = useAppUiText();
  const { t } = useTranslation();
  if (jobs.length === 0) {
    return (
      <EmptyState
        icon="ri-briefcase-line"
        title={t("recruitment.jobs.empty.title")}
        description={
          hasFilters
            ? t("recruitment.jobs.empty.description.filtered")
            : t("recruitment.jobs.empty.description.default")
        }
      >
        {hasFilters && onClearFilters && (
          <button
            onClick={onClearFilters}
            className="px-3.5 py-2 bg-white border border-input text-foreground text-xs font-semibold rounded-sm hover:bg-accent transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <i className="ri-filter-off-line text-sm" /> {t("recruitment.jobs.empty.resetFilters")}
          </button>
        )}
        <button
          onClick={onOpenCreateJob}
          className="px-3.5 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-sm shadow-sm hover:bg-primary transition-colors cursor-pointer"
        >
          {t("recruitment.postNewJob")}
        </button>
      </EmptyState>
    );
  }

  if (viewMode === "list") {
    return (
      <div className="bg-white rounded-sm border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <th scope="col" className="px-5 py-3">{$ui("Job Title")}</th>
                <th scope="col" className="px-5 py-3">{$ui("Department")}</th>
                <th scope="col" className="px-5 py-3">{$ui("Branch Location")}</th>
                <th scope="col" className="px-5 py-3">{$ui("Type")}</th>
                <th scope="col" className="px-5 py-3">{$ui("Applicants")}</th>
                <th scope="col" className="px-5 py-3">{$ui("Status")}</th>
                <th scope="col" className="px-5 py-3 text-right">{$ui("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {jobs.map((j) => {
                const count = candidates.filter((c) => c.job_posting_id === j.id).length;
                const isActive = j.status === "active";

                return (
                  <tr key={j.id} className="hover:bg-accent transition-colors">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <p className="font-semibold text-foreground">{j.title}</p>
                      <p className="text-[11px] text-muted-foreground">{j.location}</p>
                    </td>

                    <td className="px-5 py-3 whitespace-nowrap font-medium text-foreground">
                      {j.department}
                    </td>

                    <td className="px-5 py-3 whitespace-nowrap text-muted-foreground">
                      {j.branches?.name || $ui("General HQ")}
                    </td>

                    <td className="px-5 py-3 whitespace-nowrap capitalize text-foreground">
                      {j.type}
                    </td>

                    <td className="px-5 py-3 whitespace-nowrap font-semibold text-primary tabular-nums">
                      {count}
                    </td>

                    <td className="px-5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-wide border ${
                          isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-muted text-foreground border-border"
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-sm bg-current" />
                        {j.status}
                      </span>
                    </td>

                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {onAddCandidate && (
                          <button
                            onClick={() => onAddCandidate(j.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-primary bg-white border border-border hover:bg-accent rounded-sm transition-colors cursor-pointer"
                          >{$ui("Add Candidate")}</button>
                        )}
                        <button
                          onClick={() => onEditJob(j)}
                          className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-sm transition-colors cursor-pointer"
                          title={$ui("Edit")}
                        >
                          <i className="ri-edit-line text-sm" />
                        </button>
                        {isActive ? (
                          <button
                            onClick={() => onCloseJob(j.id)}
                            className="p-2 text-muted-foreground hover:text-amber-700 hover:bg-amber-50 rounded-sm transition-colors cursor-pointer"
                            title={$ui("Close")}
                          >
                            <i className="ri-archive-line text-sm" />
                          </button>
                        ) : (
                          <button
                            onClick={() => onReopenJob(j.id)}
                            className="p-2 text-muted-foreground hover:text-emerald-700 hover:bg-emerald-50 rounded-sm transition-colors cursor-pointer"
                            title={$ui("Reopen")}
                          >
                            <i className="ri-restart-line text-sm" />
                          </button>
                        )}
                        <button
                          onClick={() => onDeleteJob(j.id, j.title)}
                          className="p-2 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-sm transition-colors cursor-pointer"
                          title={$ui("Delete")}
                        >
                          <i className="ri-delete-bin-line text-sm" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {jobs.map((j) => {
        const count = candidates.filter((c) => c.job_posting_id === j.id).length;
        return (
          <JobCard
            key={j.id}
            job={j}
            candidateCount={count}
            onEdit={onEditJob}
            onClose={onCloseJob}
            onReopen={onReopenJob}
            onDelete={onDeleteJob}
            onAddCandidate={onAddCandidate}
          />
        );
      })}
    </div>
  );
});
