import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { CandidateApproval } from "../../../../types";

interface EvaluationSummaryFieldsProps {
  data: CandidateApproval;
  onChange: (updated: CandidateApproval) => void;
}

export const EvaluationSummaryFields: React.FC<EvaluationSummaryFieldsProps> = ({
  data,
  onChange,
}) => {
  const $ui = useAppUiText();
  return (
    <>
      <h3 className="text-sm font-extrabold text-foreground">{$ui("Section II: Candidate Evaluation Summary")}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-[10px] font-bold text-muted-foreground block mb-1">{$ui("Education and Skill")}</label>
          <textarea
            rows={3}
            value={data.education_and_skill}
            onChange={(e) => onChange({ ...data, education_and_skill: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary bg-white"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground block mb-1">{$ui("Work Experience")}</label>
          <textarea
            rows={3}
            value={data.work_experience}
            onChange={(e) => onChange({ ...data, work_experience: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary bg-white"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground block mb-1">{$ui("Strengths")}</label>
          <textarea
            rows={3}
            value={data.strengths}
            onChange={(e) => onChange({ ...data, strengths: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary bg-white"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-muted-foreground block mb-1">{$ui("Improvement")}</label>
          <textarea
            rows={3}
            value={data.improvement}
            onChange={(e) => onChange({ ...data, improvement: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary bg-white"
          />
        </div>
      </div>

      <div>
        <label className="text-[10px] font-bold text-muted-foreground block mb-1">{$ui("Overall Assessment")}</label>
        <textarea
          rows={3}
          value={data.overall_assessment}
          onChange={(e) => onChange({ ...data, overall_assessment: e.target.value })}
          className="w-full text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary bg-white"
        />
      </div>
    </>
  );
};
