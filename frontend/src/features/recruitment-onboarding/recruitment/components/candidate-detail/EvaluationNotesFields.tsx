import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface EvaluationNotesFieldsProps {
  strengths: string;
  concerns: string;
  notes: string;
  onStrengthsChange: (value: string) => void;
  onConcernsChange: (value: string) => void;
  onNotesChange: (value: string) => void;
}

export const EvaluationNotesFields = memo(function EvaluationNotesFields({
  strengths,
  concerns,
  notes,
  onStrengthsChange,
  onConcernsChange,
  onNotesChange,
}: EvaluationNotesFieldsProps) {
  const $ui = useAppUiText();
  return (
    <>
      {/* Strengths & Concerns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Candidate Strengths & Highlights")}</label>
          <textarea
            rows={2}
            value={strengths}
            onChange={(e) => onStrengthsChange(e.target.value)}
            placeholder={$ui("Key technical depth, communication, relevant wins...")}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-sm text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Areas of Concern / Red Flags")}</label>
          <textarea
            rows={2}
            value={concerns}
            onChange={(e) => onConcernsChange(e.target.value)}
            placeholder={$ui("Skill gaps, notice period risks, compensation mismatch...")}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-sm text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Full Evaluation Remarks */}
      <div>
        <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Detailed Evaluation Remarks & Sign-off Notes")}<span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={3}
          required
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder={$ui("Detailed synthesis of candidate responses, behavioral observations, and justification for recommendation...")}
          className="w-full px-3.5 py-2 bg-muted border border-border rounded-sm text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
        />
      </div>
    </>
  );
});
