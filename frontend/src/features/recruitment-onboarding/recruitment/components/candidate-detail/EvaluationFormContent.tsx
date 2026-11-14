import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Candidate, Interview } from "../../types";
import { EvaluationCandidateOfferDetails } from "./EvaluationCandidateOfferDetails";
import { EvaluationCriteriaRatings } from "./EvaluationCriteriaRatings";
import { EvaluationRecommendationSelector } from "./EvaluationRecommendationSelector";
import { EvaluationCandidateBanner } from "./EvaluationCandidateBanner";
import { EvaluationNotesFields } from "./EvaluationNotesFields";
import { EvaluationFormFooter } from "./EvaluationFormFooter";
import { useEvaluationFormState } from "./useEvaluationFormState";

export interface EvaluationFormContentProps {
  meta: {
    title: string;
    subtitle: string;
    badge: string;
    responsible: string;
    criteria: string[];
  };
  stageKey: string;
  candidate: Candidate;
  interviews?: Interview[];
  existingInterview?: Interview;
  defaultEvaluatorName: string;
  canUserFeedback?: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    stageKey: string;
    evaluatorName: string;
    date: string;
    overallScore: number;
    recommendation: any;
    competencies: Record<string, number>;
    strengths: string;
    concerns: string;
    notes: string;
    interviewId?: string;
  }) => Promise<void>;
}

export function EvaluationFormContent({
  meta,
  stageKey,
  candidate,
  interviews = [],
  existingInterview,
  defaultEvaluatorName,
  canUserFeedback,
  submitting,
  onClose,
  onSubmit,
}: EvaluationFormContentProps) {
  const $ui = useAppUiText();
  const {
    evaluator,
    setEvaluator,
    date,
    setDate,
    overallScore,
    setOverallScore,
    recommendation,
    setRecommendation,
    competencyScores,
    setCompetencyScores,
    strengths,
    setStrengths,
    concerns,
    setConcerns,
    notes,
    setNotes,
    offerDepartment,
    setOfferDepartment,
    director,
    setDirector,
    officerPosition,
    setOfficerPosition,
    probationSalary,
    setProbationSalary,
    afterProbationSalary,
    setAfterProbationSalary,
    onBoardDate,
    setOnBoardDate,
    panelInfo,
    exportingWord,
    handleExportPdf,
    handleExportWord,
    handleSubmit,
  } = useEvaluationFormState({
    meta,
    stageKey,
    candidate,
    interviews,
    existingInterview,
    defaultEvaluatorName,
    onSubmit,
  });

  const canSubmit = !submitting && Boolean(notes.trim()) && Boolean(canUserFeedback);

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
      {!canUserFeedback && (
        <div className="flex items-center gap-2.5 p-3.5 bg-amber-50 rounded-sm border border-amber-200 text-xs font-semibold text-amber-800">
          <i className="ri-lock-line text-base text-amber-600 shrink-0" />
          <span>{$ui("Access Restricted: Only invited interviewers or recruiters can record evaluation feedback.")}</span>
        </div>
      )}

      {/* Candidate Banner with Quick Export */}
      <EvaluationCandidateBanner
        candidate={candidate}
        responsibleRole={meta.responsible}
        exportingWord={exportingWord}
        onExportPdf={handleExportPdf}
        onExportWord={handleExportWord}
      />

      {/* 1. Department Hiring Recommendation Selector */}
      <EvaluationRecommendationSelector
        recommendation={recommendation}
        onSelectRecommendation={setRecommendation}
      />

      {/* 2. Offer Details */}
      <EvaluationCandidateOfferDetails
        offerDepartment={offerDepartment}
        setOfferDepartment={setOfferDepartment}
        director={director}
        setDirector={setDirector}
        officerPosition={officerPosition}
        setOfficerPosition={setOfficerPosition}
        onBoardDate={onBoardDate}
        setOnBoardDate={setOnBoardDate}
        probationSalary={probationSalary}
        setProbationSalary={setProbationSalary}
        afterProbationSalary={afterProbationSalary}
        setAfterProbationSalary={setAfterProbationSalary}
      />

      {/* Meta Row: Evaluator & Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1.5">{$ui("Interviewer / Evaluator")}<span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={evaluator}
            onChange={(e) => setEvaluator(e.target.value)}
            placeholder={$ui("Interviewer name")}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-sm text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
          {panelInfo?.panelMembers && panelInfo.panelMembers.length > 1 && (
            <p className="text-[10px] text-muted-foreground mt-1.5 flex items-center gap-1">
              <i className="ri-team-line text-primary" />
              <span>{$ui("Invited Panel:")}<strong>{$ui(panelInfo.panelMembers.map((m) => m.name).join(", "))}</strong>
              </span>
            </p>
          )}
        </div>

        <div>
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1.5">{$ui("Interview Date")}<span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-sm text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Competency Ratings and Overall Score */}
      <EvaluationCriteriaRatings
        criteria={meta.criteria}
        competencyScores={competencyScores}
        onUpdateCompetencyScore={(crit, val) => setCompetencyScores((prev) => ({ ...prev, [crit]: val }))}
        overallScore={overallScore}
        onUpdateOverallScore={setOverallScore}
      />

      {/* Strengths, Concerns & Full Evaluation Remarks */}
      <EvaluationNotesFields
        strengths={strengths}
        concerns={concerns}
        notes={notes}
        onStrengthsChange={setStrengths}
        onConcernsChange={setConcerns}
        onNotesChange={setNotes}
      />

      {/* Action Footer */}
      <EvaluationFormFooter
        exportingWord={exportingWord}
        submitting={submitting}
        canSubmit={canSubmit}
        onExportPdf={handleExportPdf}
        onExportWord={handleExportWord}
        onClose={onClose}
      />
    </form>
  );
}
