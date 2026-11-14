import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface EvaluationCriteriaRatingsProps {
  criteria: string[];
  competencyScores: Record<string, number>;
  onUpdateCompetencyScore: (crit: string, val: number) => void;
  overallScore: number;
  onUpdateOverallScore: (score: number) => void;
}

export const EvaluationCriteriaRatings = memo(function EvaluationCriteriaRatings({
  criteria,
  competencyScores,
  onUpdateCompetencyScore,
  overallScore,
  onUpdateOverallScore,
}: EvaluationCriteriaRatingsProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      {/* Competency Ratings */}
      <div>
        <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-2">{$ui("Competency Criteria Ratings (1–5)")}</label>
        <div className="space-y-2.5 bg-muted p-3.5 rounded-sm border border-border">
          {criteria.map((crit) => {
            const score = competencyScores[crit] || 4;
            return (
              <div key={crit} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{crit}</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateCompetencyScore(crit, val)}
                      className={`w-7 h-7 rounded-sm text-xs font-bold transition-all cursor-pointer ${
                        val === score
                          ? "bg-primary text-primary-foreground shadow-2xs scale-105"
                          : "bg-white border border-border text-muted-foreground hover:border-gray-400"
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Overall Score */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider">{$ui("Overall Performance Rating")}</label>
          <span className="text-xs font-black text-primary">
            {overallScore === 5
              ? $ui("5/5 - Exceptional Fit")
              : overallScore === 4
              ? $ui("4/5 - Strong Candidate")
              : overallScore === 3
              ? $ui("3/5 - Meets Requirements")
              : overallScore === 2
              ? $ui("2/5 - Borderline / Gaps")
              : $ui("1/5 - Unsatisfactory")}
          </span>
        </div>
        <div className="flex items-center justify-center gap-3 py-2.5 bg-muted rounded-sm border border-border">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => onUpdateOverallScore(star)}
              className={`text-2xl cursor-pointer transition-transform hover:scale-115 ${
                star <= overallScore ? "text-amber-400" : "text-gray-200"
              }`}
            >
              <i className={star <= overallScore ? "ri-star-fill" : "ri-star-line"} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
