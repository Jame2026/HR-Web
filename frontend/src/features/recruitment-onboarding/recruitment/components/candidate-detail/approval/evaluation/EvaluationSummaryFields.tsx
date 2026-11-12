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
  return (
    <>
      <h3 className="text-sm font-extrabold text-gray-900">
        Section II: Candidate Evaluation Summary
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-[10px] font-bold text-gray-400 block mb-1">
            Education and Skill
          </label>
          <textarea
            rows={3}
            value={data.education_and_skill}
            onChange={(e) => onChange({ ...data, education_and_skill: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#253C7D] bg-white"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-gray-400 block mb-1">
            Work Experience
          </label>
          <textarea
            rows={3}
            value={data.work_experience}
            onChange={(e) => onChange({ ...data, work_experience: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#253C7D] bg-white"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-gray-400 block mb-1">
            Strengths
          </label>
          <textarea
            rows={3}
            value={data.strengths}
            onChange={(e) => onChange({ ...data, strengths: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#253C7D] bg-white"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold text-gray-400 block mb-1">
            Improvement
          </label>
          <textarea
            rows={3}
            value={data.improvement}
            onChange={(e) => onChange({ ...data, improvement: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#253C7D] bg-white"
          />
        </div>
      </div>

      <div>
        <label className="text-[10px] font-bold text-gray-400 block mb-1">
          Overall Assessment
        </label>
        <textarea
          rows={3}
          value={data.overall_assessment}
          onChange={(e) => onChange({ ...data, overall_assessment: e.target.value })}
          className="w-full text-xs p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#253C7D] bg-white"
        />
      </div>
    </>
  );
};
