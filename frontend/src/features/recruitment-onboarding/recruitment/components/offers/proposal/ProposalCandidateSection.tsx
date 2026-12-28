import { CheckIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate, HiringRequest } from "../../../types";

interface ProposalCandidateSectionProps {
  candidate?: Candidate | null;
  activeCandidate: Candidate | null;
  eligibleCandidates: Candidate[];
  selectedCandidateId: string;
  setSelectedCandidateId: (id: string) => void;
  matchedReq: HiringRequest | null;
  hiringRequests: HiringRequest[];
  selectedReqId: string;
  setSelectedReqId: (id: string) => void;
}

export const ProposalCandidateSection = memo(function ProposalCandidateSection({
  candidate,
  activeCandidate,
  eligibleCandidates,
  selectedCandidateId,
  setSelectedCandidateId,
  matchedReq,
  hiringRequests,
  selectedReqId,
  setSelectedReqId,
}: ProposalCandidateSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-muted border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
          <i className="ri-user-star-line text-blue-600" />{$ui("Candidate & Requisition Reference")}</span>
        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 inline-flex items-center gap-1"><CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />{$ui("Auto-bound from System")}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-foreground block mb-1">{$ui("Selected Candidate")}</label>
          {candidate ? (
            <div className="p-2.5 bg-white border border-border rounded-lg text-sm font-bold text-foreground flex items-center justify-between">
              <span>{candidate.full_name}</span>
              <span className="text-xs font-normal text-muted-foreground">{candidate.email || candidate.phone}</span>
            </div>
          ) : eligibleCandidates.length === 0 ? (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-amber-800">{$ui("No eligible candidates available &mdash; all candidates at this stage already have active salary proposals.")}</div>
          ) : (
            <select
              value={selectedCandidateId}
              onChange={(e) => setSelectedCandidateId(e.target.value)}
              className="w-full p-2.5 bg-white border border-border rounded-lg text-sm font-bold text-foreground focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            >
              {eligibleCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} — {c.job_postings?.title || $ui("Applicant")} ({c.stage.replace(/_/g, " ")})
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground block mb-1">{$ui("Associated Requisition / Job")}</label>
          <select
            value={matchedReq?.id || selectedReqId}
            onChange={(e) => setSelectedReqId(e.target.value)}
            className="w-full p-2.5 bg-white border border-border rounded-lg text-sm font-bold text-foreground focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          >
            {matchedReq && (
              <option value={matchedReq.id}>
                {matchedReq.title} ({matchedReq.department}) — {matchedReq.business_unit || $ui("OPS")}
              </option>
            )}
            {hiringRequests
              .filter((r) => r.id !== matchedReq?.id)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.department}{$ui(") — Budget: $")}{r.salary_min || 0} - ${r.salary_max || 0}
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Readonly info summary pills */}
      <div className="mt-3 pt-3 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div>
          <span className="text-muted-foreground block text-[10px] uppercase font-bold">{$ui("Role")}</span>
          <span className="font-semibold text-foreground">
            {matchedReq?.title || activeCandidate?.job_postings?.title || $ui("Specialist")}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground block text-[10px] uppercase font-bold">{$ui("Department")}</span>
          <span className="font-semibold text-foreground">
            {matchedReq?.department || activeCandidate?.job_postings?.department || $ui("Operations")}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground block text-[10px] uppercase font-bold">{$ui("Req Budget")}</span>
          <span className="font-semibold text-blue-700">
            {matchedReq?.salary_min ? $ui("${{value0}} – ${{value1}}", { value0: (matchedReq.salary_min), value1: (matchedReq.salary_max) }) : $ui("Open")}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground block text-[10px] uppercase font-bold">{$ui("Candidate Ask")}</span>
          <span className="font-semibold text-emerald-700">
            {activeCandidate?.expected_salary ? $ui("${{value0}}/mo", { value0: (activeCandidate.expected_salary) }) : $ui("Not specified")}
          </span>
        </div>
      </div>
    </div>
  );
});
