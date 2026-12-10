import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Interview } from "../../types";

interface FeedbackModalProps {
  isOpen: boolean;
  interview: Interview | null;
  score: number;
  setScore: (score: number) => void;
  notes: string;
  setNotes: (notes: string) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void;
}

export const FeedbackModal = memo(function FeedbackModal({
  isOpen,
  interview,
  score,
  setScore,
  notes,
  setNotes,
  saving,
  onClose,
  onSubmit,
}: FeedbackModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !interview) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/40 backdrop-blur-xs overflow-y-auto no-scrollbar"
      onClick={() => !saving && onClose()}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-border overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-border bg-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
              <i className="ri-feedback-line" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">{$ui("Record Interview Feedback")}</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Evaluation for")}{interview.candidates?.full_name || $ui("Applicant")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Performance Score")}</label>
            <div className="flex items-center justify-center gap-3 py-2 bg-muted rounded-2xl border border-border">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setScore(star)}
                  className={`text-2xl cursor-pointer transition-transform hover:scale-110 ${
                    star <= score ? "text-amber-400" : "text-gray-200"
                  }`}
                >
                  <i className={star <= score ? "ri-star-fill" : "ri-star-line"} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Evaluation Remarks & Recommendations")}</label>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={$ui("Candidate problem solving, communication clarity, culture fit, recommendations...")}
              className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-50"
            >
              {saving ? $ui("Saving...") : $ui("Save Evaluation")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
