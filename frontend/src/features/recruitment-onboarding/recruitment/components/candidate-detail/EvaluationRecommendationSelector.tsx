import { memo } from "react";
import { RECOMMENDATIONS } from "./interviewEvaluationUtils";

interface EvaluationRecommendationSelectorProps {
  recommendation: "recommend_to_hire" | "hold" | "do_not_recommend" | "available_another";
  onSelectRecommendation: (rec: "recommend_to_hire" | "hold" | "do_not_recommend" | "available_another") => void;
}

export const EvaluationRecommendationSelector = memo(function EvaluationRecommendationSelector({
  recommendation,
  onSelectRecommendation,
}: EvaluationRecommendationSelectorProps) {
  return (
    <div>
      <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-2">
        Department Hiring Decision <span className="text-rose-500">*</span>
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {RECOMMENDATIONS.map((rec) => {
          const isSelected = recommendation === rec.key;
          return (
            <button
              key={rec.key}
              type="button"
              onClick={() => onSelectRecommendation(rec.key)}
              className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                isSelected
                  ? `${rec.color} ring-2 ring-[#253C7D]/20 shadow-2xs font-extrabold`
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              <i className={isSelected ? "ri-checkbox-circle-fill text-sm" : "ri-checkbox-blank-circle-line text-sm text-gray-400"} />
              <span>{rec.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
