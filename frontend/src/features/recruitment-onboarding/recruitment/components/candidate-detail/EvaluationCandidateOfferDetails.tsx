import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { getCurrentIsoDatePlaceholder } from "@/components/common/datePlaceholders";

interface EvaluationCandidateOfferDetailsProps {
  offerDepartment: string;
  setOfferDepartment: (v: string) => void;
  director: string;
  setDirector: (v: string) => void;
  officerPosition: string;
  setOfficerPosition: (v: string) => void;
  onBoardDate: string;
  setOnBoardDate: (v: string) => void;
  probationSalary: string;
  setProbationSalary: (v: string) => void;
  afterProbationSalary: string;
  setAfterProbationSalary: (v: string) => void;
}

export const EvaluationCandidateOfferDetails = memo(function EvaluationCandidateOfferDetails({
  offerDepartment,
  setOfferDepartment,
  director,
  setDirector,
  officerPosition,
  setOfficerPosition,
  onBoardDate,
  setOnBoardDate,
  probationSalary,
  setProbationSalary,
  afterProbationSalary,
  setAfterProbationSalary,
}: EvaluationCandidateOfferDetailsProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-muted p-4 rounded-sm border border-border space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
          <i className="ri-file-paper-2-line text-primary" />{$ui("Offer Details (For Successful Applicants Only)")}</span>
        <span className="text-[10px] text-muted-foreground font-semibold">{$ui("Included in Results Form")}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Office Department")}</label>
          <input
            type="text"
            value={offerDepartment}
            onChange={(e) => setOfferDepartment(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-sm text-xs font-semibold text-foreground"
            placeholder={$ui("Department name")}
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Director / Unit")}</label>
          <input
            type="text"
            value={director}
            onChange={(e) => setDirector(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-sm text-xs font-semibold text-foreground"
            placeholder={$ui("Director title / Unit")}
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Officer Position")}</label>
          <input
            type="text"
            value={officerPosition}
            onChange={(e) => setOfficerPosition(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-sm text-xs font-semibold text-foreground"
            placeholder={$ui("Position title")}
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("On-Board Date")}</label>
          <input
            type="text"
            value={onBoardDate}
            onChange={(e) => setOnBoardDate(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-sm text-xs font-semibold text-foreground"
            placeholder={getCurrentIsoDatePlaceholder()}
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Probation Salary")}</label>
          <input
            type="text"
            value={probationSalary}
            onChange={(e) => setProbationSalary(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-sm text-xs font-semibold text-foreground"
            placeholder={$ui("e.g. $1,200 (Net)")}
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("After Probation Salary")}</label>
          <input
            type="text"
            value={afterProbationSalary}
            onChange={(e) => setAfterProbationSalary(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-sm text-xs font-semibold text-foreground"
            placeholder={$ui("e.g. $1,500 (Net)")}
          />
        </div>
      </div>
    </div>
  );
});
