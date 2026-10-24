import { memo } from "react";
import type { Candidate, Interview, CandidateApproval } from "../../../types";
import { useInterviewPanels } from "./evaluation/useInterviewPanels";
import { EvaluationSummaryFields } from "./evaluation/EvaluationSummaryFields";
import { InterviewPanelsSection } from "./evaluation/InterviewPanelsSection";

interface TabProps {
  data: CandidateApproval;
  onChange: (updated: CandidateApproval) => void;
  candidate?: Candidate;
  interviews?: Interview[];
}

export const ApprovalEvaluationTab = memo(function ApprovalEvaluationTab({
  data,
  onChange,
  interviews = [],
}: TabProps) {
  const {
    panels,
    buEmployees,
    loadingEmployees,
    hasLegacyMockPanels,
    handleInviteEmployee,
    handleAddCustomPanel,
    handleImportInterviews,
    handleRemovePanel,
    handleNameChange,
    handleFieldChange,
    handleClearLegacyMocks,
  } = useInterviewPanels({
    data,
    onChange,
    interviews,
  });

  return (
    <div className="space-y-4">
      <EvaluationSummaryFields data={data} onChange={onChange} />

      <InterviewPanelsSection
        businessUnit={data.business_unit}
        panels={panels}
        buEmployees={buEmployees}
        loadingEmployees={loadingEmployees}
        hasLegacyMockPanels={hasLegacyMockPanels}
        interviewsLength={interviews.length}
        handleClearLegacyMocks={handleClearLegacyMocks}
        handleImportInterviews={handleImportInterviews}
        handleInviteEmployee={handleInviteEmployee}
        handleAddCustomPanel={handleAddCustomPanel}
        handleNameChange={handleNameChange}
        handleFieldChange={handleFieldChange}
        handleRemovePanel={handleRemovePanel}
      />
    </div>
  );
});
