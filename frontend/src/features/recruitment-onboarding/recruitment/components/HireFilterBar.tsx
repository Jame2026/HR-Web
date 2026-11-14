import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Branch, Job, HireTab } from "../types";
import { PIPELINE_STAGES, STAGE_CONFIG } from "../constants";

interface HireFilterBarProps {
  activeTab: HireTab;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterJobStatus: string;
  setFilterJobStatus: (status: string) => void;
  filterDepartment?: string;
  setFilterDepartment?: (dept: string) => void;
  filterBranch?: string;
  setFilterBranch?: (branch: string) => void;
  filterCandidateStage: string;
  setFilterCandidateStage: (stage: string) => void;
  filterCandidateJob: string;
  setFilterCandidateJob: (jobId: string) => void;
  filterInterviewStatus: string;
  setFilterInterviewStatus: (status: string) => void;
  jobViewMode: "grid" | "list";
  setJobViewMode: (mode: "grid" | "list") => void;
  candidateViewMode: "cards" | "list";
  setCandidateViewMode: (mode: "cards" | "list") => void;
  departments?: string[];
  branches?: Branch[];
  jobs: Job[];
}

export const HireFilterBar = memo(function HireFilterBar({
  activeTab,
  searchQuery,
  setSearchQuery,
  filterJobStatus,
  setFilterJobStatus,
  filterCandidateStage,
  setFilterCandidateStage,
  filterCandidateJob,
  setFilterCandidateJob,
  filterInterviewStatus,
  setFilterInterviewStatus,
  jobViewMode,
  setJobViewMode,
  candidateViewMode,
  setCandidateViewMode,
  jobs,
}: HireFilterBarProps) {
  const $ui = useAppUiText();
  const isJobs = activeTab === "jobs";
  const isCandidates = activeTab === "candidates";
  const isInterviews = activeTab === "interviews";

  return (
    <div className="bg-white rounded-2xl border border-border p-3 shadow-2xs mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-0">
        {/* Search Input */}
        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isJobs ? $ui("Search jobs...") : isCandidates ? $ui("Search candidates...") : $ui("Search...")}
            className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <i className="ri-close-circle-fill text-xs" />
            </button>
          )}
        </div>

        {/* Dynamic Status Filter Pills */}
        {isJobs && (
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "all", label: "All Jobs", count: jobs.length },
              { key: "active", label: "Active Only", count: jobs.filter((j) => j.status === "active").length },
              { key: "closed", label: "Closed", count: jobs.filter((j) => j.status === "closed").length },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setFilterJobStatus(p.key)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  filterJobStatus === p.key ? "bg-primary text-primary-foreground border-primary shadow-xs" : "bg-white hover:bg-accent text-foreground border-border"
                }`}
              >
                <span>{$ui(p.label)}</span>
                <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${filterJobStatus === p.key ? "bg-white/20 text-white" : "bg-muted text-foreground"}`}>
                  {p.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {isCandidates && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterCandidateStage("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                filterCandidateStage === "all" ? "bg-primary text-primary-foreground border-primary shadow-xs" : "bg-white hover:bg-accent text-foreground border-border"
              }`}
            >{$ui("All Stages")}</button>
            {PIPELINE_STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterCandidateStage(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  filterCandidateStage === st ? "bg-primary text-primary-foreground border-primary shadow-xs" : "bg-white hover:bg-accent text-foreground border-border"
                }`}
              >
                {STAGE_CONFIG[st]?.label || st}
              </button>
            ))}
          </div>
        )}

        {isInterviews && (
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "all", label: "All Interviews" },
              { key: "scheduled", label: "Scheduled" },
              { key: "completed", label: "Completed" },
              { key: "cancelled", label: "Cancelled" },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setFilterInterviewStatus(p.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  filterInterviewStatus === p.key ? "bg-primary text-primary-foreground border-primary shadow-xs" : "bg-white hover:bg-accent text-foreground border-border"
                }`}
              >
                {$ui(p.label)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right Controls: Vacancy select & View Mode buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {isCandidates && (
          <select
            value={filterCandidateJob}
            onChange={(e) => setFilterCandidateJob(e.target.value)}
            className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer max-w-[150px] truncate"
          >
            <option value="all">{$ui("All Vacancies")}</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        )}

        <div className="flex items-center bg-muted p-0.5 rounded-lg border border-border">
          <button
            type="button"
            onClick={() => (isJobs ? setJobViewMode("grid") : setCandidateViewMode("cards"))}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              (isJobs ? jobViewMode === "grid" : candidateViewMode === "cards") ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-layout-grid-fill" />
          </button>
          <button
            type="button"
            onClick={() => (isJobs ? setJobViewMode("list") : setCandidateViewMode("list"))}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              (isJobs ? jobViewMode === "list" : candidateViewMode === "list") ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-list-check" />
          </button>
        </div>
      </div>
    </div>
  );
});
