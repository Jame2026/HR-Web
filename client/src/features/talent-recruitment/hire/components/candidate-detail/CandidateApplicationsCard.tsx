import { memo, useState } from "react";
import type { Candidate, Job, CandidateApplication } from "../../types";
import { CandidateApplicationsTable } from "./CandidateApplicationsTable";
import { SubmitApplicationModal } from "./SubmitApplicationModal";

interface CandidateApplicationsCardProps {
  candidate: Candidate;
  jobs?: Job[];
  onAddApplication?: (jobPostingId: string, source?: string, notes?: string) => Promise<boolean>;
}

export const CandidateApplicationsCard = memo(function CandidateApplicationsCard({
  candidate,
  jobs = [],
  onAddApplication,
}: CandidateApplicationsCardProps) {
  const [showAddModal, setShowAddModal] = useState(false);

  // Combine applications from candidate_applications or fallback to primary application
  const applications: CandidateApplication[] = candidate.applications && candidate.applications.length > 0
    ? candidate.applications
    : candidate.job_posting_id
    ? [
        {
          id: "primary",
          candidate_id: candidate.id,
          job_posting_id: candidate.job_posting_id,
          stage: candidate.stage,
          rating: candidate.rating,
          source: candidate.source,
          applied_at: candidate.applied_at,
          outcome: candidate.stage === "hired" ? "hired" : candidate.stage === "rejected" ? "rejected" : "in_progress",
          notes: candidate.notes,
          job_postings: candidate.job_postings ? {
            id: candidate.job_postings.id,
            title: candidate.job_postings.title,
            department: candidate.job_postings.department,
            branches: candidate.job_postings.branches,
          } : null,
        },
      ]
    : [];

  return (
    <div className="bg-white rounded-3xl border border-gray-200/80 p-6 shadow-2xs space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <i className="ri-history-line text-[#253C7D]" />
              <span>Full Candidate History &amp; Applications</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
              {applications.length} {applications.length === 1 ? "Application" : "Applications"}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 mt-0.5">
            Complete track record across all jobs this candidate applied for
          </p>
        </div>

        {onAddApplication && jobs.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-3 py-1.5 bg-[#253C7D] hover:bg-[#1E3064] text-white text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-add-line" /> Submit for Another Job
          </button>
        )}
      </div>

      <CandidateApplicationsTable applications={applications} />

      {onAddApplication && (
        <SubmitApplicationModal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          candidateName={candidate.full_name}
          candidateSource={candidate.source}
          jobs={jobs}
          onAddApplication={onAddApplication}
        />
      )}
    </div>
  );
});
