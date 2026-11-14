import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface CandidateEvaluationWidgetProps {
  rating: number;
  onRate: (star: number) => void;
}

export const CandidateEvaluationWidget = memo(function CandidateEvaluationWidget({
  rating,
  onRate,
}: CandidateEvaluationWidgetProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-sm border border-border p-6 shadow-2xs space-y-3">
      <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("CANDIDATE EVALUATION")}</span>
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onRate(star)}
            className={`text-2xl cursor-pointer transition-colors ${
              star <= (rating || 0) ? "text-amber-400" : "text-gray-200 hover:text-amber-300"
            }`}
          >
            <i className={star <= (rating || 0) ? "ri-star-fill" : "ri-star-line"} />
          </button>
        ))}
      </div>
      <p className="text-xs font-bold text-muted-foreground">{rating || 0}{" "}{$ui("/ 5 Stars")}</p>
    </div>
  );
});
