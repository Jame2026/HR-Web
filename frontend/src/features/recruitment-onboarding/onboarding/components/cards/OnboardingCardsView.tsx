import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { OnboardingRequest, OnboardingDoc, HireDocument } from "../../types";
import { OnboardingCard } from "./OnboardingCard";

interface OnboardingCardsViewProps {
  requests: OnboardingRequest[];
  documents: OnboardingDoc[];
  expandedRequest: string | null;
  onToggleExpand: (id: string) => void;
  getDocsForRequestAndStage: (reqId: string, stageKey: string) => OnboardingDoc[];
  getStageProgress: (reqId: string, stageKey: string) => number;
  isStageComplete: (reqId: string, stageKey: string) => boolean;
  isDocOverdue: (doc: OnboardingDoc) => boolean;
  onApprove: (req: OnboardingRequest) => void;
  onAdvanceStage: (req: OnboardingRequest) => void;
  onRegressStage?: (req: OnboardingRequest) => void;
  onCompleteOnboarding: (req: OnboardingRequest) => void;
  onPopulateDefaultChecklist: (req: OnboardingRequest) => void;
  onDeleteRequest: (req: OnboardingRequest) => void;
  onOpenDocModal: (req: OnboardingRequest, stageKey: string) => void;
  onOpenEditDocModal: (req: OnboardingRequest, doc: OnboardingDoc) => void;
  onBulkSetDeadline: (req: OnboardingRequest, stageKey: string, days: number) => void;
  onRefresh: () => void;
  onStartOnboarding: () => void;
  hireDocumentsByRequestId?: Record<string, HireDocument[]>;
  onSyncHireDocs?: (req: OnboardingRequest, hireDocs: HireDocument[]) => void;
  onAttachHireDoc?: (req: OnboardingRequest, doc: OnboardingDoc, hireDoc: HireDocument) => void;
  onAddHireDocToChecklist?: (req: OnboardingRequest, hireDoc: HireDocument, stageKey: string) => void;
}

export const OnboardingCardsView = memo(function OnboardingCardsView({
  requests,
  documents,
  expandedRequest,
  onToggleExpand,
  getDocsForRequestAndStage,
  getStageProgress,
  isStageComplete,
  isDocOverdue,
  onApprove,
  onAdvanceStage,
  onRegressStage,
  onCompleteOnboarding,
  onPopulateDefaultChecklist,
  onDeleteRequest,
  onOpenDocModal,
  onOpenEditDocModal,
  onBulkSetDeadline,
  onRefresh,
  onStartOnboarding,
  hireDocumentsByRequestId,
  onSyncHireDocs,
  onAttachHireDoc,
  onAddHireDocToChecklist,
}: OnboardingCardsViewProps) {
  const $ui = useAppUiText();
  if (requests.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-border p-12 text-center shadow-2xs">
        <div className="w-12 h-12 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-2xl mx-auto mb-2">
          <i className="ri-user-follow-line" />
        </div>
        <p className="font-extrabold text-sm text-foreground">{$ui("No Onboarding Journeys Found")}</p>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No active employee onboarding journeys match the selected stage, status, or search query.")}</p>
        <button
          onClick={onStartOnboarding}
          className="mt-4 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs hover:bg-primary transition-all cursor-pointer"
        >{$ui("+ Start Onboarding")}</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {requests.map((req) => (
        <OnboardingCard
          key={req.id}
          request={req}
          documents={documents}
          isExpanded={expandedRequest === req.id}
          onToggleExpand={(id) => onToggleExpand(expandedRequest === id ? "" : id)}
          getDocsForRequestAndStage={getDocsForRequestAndStage}
          getStageProgress={getStageProgress}
          isStageComplete={isStageComplete}
          isDocOverdue={isDocOverdue}
          onApprove={onApprove}
          onAdvanceStage={onAdvanceStage}
          onRegressStage={onRegressStage}
          onCompleteOnboarding={onCompleteOnboarding}
          onPopulateDefaultChecklist={onPopulateDefaultChecklist}
          onDeleteRequest={onDeleteRequest}
          onOpenDocModal={onOpenDocModal}
          onOpenEditDocModal={onOpenEditDocModal}
          onBulkSetDeadline={onBulkSetDeadline}
          onRefresh={onRefresh}
          hireDocs={hireDocumentsByRequestId?.[req.id] || []}
          onSyncHireDocs={onSyncHireDocs}
          onAttachHireDoc={onAttachHireDoc}
          onAddHireDocToChecklist={onAddHireDocToChecklist}
        />
      ))}
    </div>
  );
});
