import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../types";

interface CandidateNotesCardProps {
  candidate: Candidate;
  isEditingNotes: boolean;
  setIsEditingNotes: (editing: boolean) => void;
  notesText: string;
  setNotesText: (text: string) => void;
  savingNotes: boolean;
  onSaveNotes: () => void;
}

export const CandidateNotesCard = memo(function CandidateNotesCard({
  candidate,
  isEditingNotes,
  setIsEditingNotes,
  notesText,
  setNotesText,
  savingNotes,
  onSaveNotes,
}: CandidateNotesCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-sm border border-border p-6 shadow-2xs">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-foreground">{$ui("Recruiter Notes")}</h2>
        {!isEditingNotes && (
          <button
            onClick={() => setIsEditingNotes(true)}
            className="px-3 py-1.5 bg-white hover:bg-accent text-foreground border border-border text-xs font-bold rounded-sm shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-edit-line text-xs" />{$ui("Edit Notes")}</button>
        )}
      </div>

      {isEditingNotes ? (
        <div className="space-y-3">
          <textarea
            rows={4}
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            placeholder={$ui("Candidate background, salary expectations, recruiter impressions...")}
            className="w-full p-3.5 bg-muted border border-border rounded-sm text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-[#172B4D]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditingNotes(false)}
              className="px-3.5 py-1.5 text-xs font-bold text-foreground hover:bg-accent rounded-sm transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="button"
              disabled={savingNotes}
              onClick={onSaveNotes}
              className="px-4 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-sm transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              {savingNotes ? $ui("Saving...") : $ui("Save Notes")}
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-muted rounded-sm border border-border text-xs text-foreground leading-relaxed min-h-[60px]">
          {candidate.notes || $ui("No candidate evaluation notes recorded yet.")}
        </div>
      )}
    </div>
  );
});
