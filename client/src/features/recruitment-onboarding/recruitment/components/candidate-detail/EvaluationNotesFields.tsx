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
  return (
    <>
      {/* Strengths & Concerns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-1">
            Candidate Strengths &amp; Highlights
          </label>
          <textarea
            rows={2}
            value={strengths}
            onChange={(e) => onStrengthsChange(e.target.value)}
            placeholder="Key technical depth, communication, relevant wins..."
            className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:bg-white focus:outline-none focus:border-[#253C7D]"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-1">
            Areas of Concern / Red Flags
          </label>
          <textarea
            rows={2}
            value={concerns}
            onChange={(e) => onConcernsChange(e.target.value)}
            placeholder="Skill gaps, notice period risks, compensation mismatch..."
            className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:bg-white focus:outline-none focus:border-[#253C7D]"
          />
        </div>
      </div>

      {/* Full Evaluation Remarks */}
      <div>
        <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-1">
          Detailed Evaluation Remarks &amp; Sign-off Notes <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={3}
          required
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Detailed synthesis of candidate responses, behavioral observations, and justification for recommendation..."
          className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:bg-white focus:outline-none focus:border-[#253C7D]"
        />
      </div>
    </>
  );
});
