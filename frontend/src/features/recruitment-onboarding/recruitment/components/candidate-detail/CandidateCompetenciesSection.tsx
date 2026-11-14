import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../types";

interface CandidateCompetenciesSectionProps {
  candidate: Candidate;
  isEditingNotes: boolean;
  setIsEditingNotes: (editing: boolean) => void;
  notesText: string;
  setNotesText: (text: string) => void;
  savingNotes: boolean;
  onSaveNotes: () => void;
}

export const CandidateCompetenciesSection = memo(function CandidateCompetenciesSection({
  candidate,
  isEditingNotes,
  setIsEditingNotes,
  notesText,
  setNotesText,
  savingNotes,
  onSaveNotes,
}: CandidateCompetenciesSectionProps) {
  const $ui = useAppUiText();
  const skillsList = Array.isArray(candidate.skills) ? candidate.skills : [];
  const languagesList = Array.isArray(candidate.languages) ? candidate.languages : [];
  const tagsList = Array.isArray(candidate.tags) ? candidate.tags : [];

  return (
    <>
      {/* Section 3: Skills, Languages & Tags */}
      {(skillsList.length > 0 || languagesList.length > 0 || tagsList.length > 0) && (
        <div className="pt-5 border-t border-border space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-sm bg-amber-500" />
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest">{$ui("Core Competencies, Languages & Tags")}</h3>
          </div>

          <div className="space-y-3">
            {skillsList.length > 0 && (
              <div className="flex items-start gap-3">
                <span className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider w-24 pt-1">{$ui("Skills:")}</span>
                <div className="flex items-center gap-1.5 flex-wrap flex-1">
                  {skillsList.map((skill) => (
                    <span
                      key={skill}
                      className="px-3 py-1 rounded-sm bg-indigo-50/80 text-indigo-800 font-bold text-xs border border-indigo-200/60 shadow-2xs"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {languagesList.length > 0 && (
              <div className="flex items-start gap-3">
                <span className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider w-24 pt-1">{$ui("Languages:")}</span>
                <div className="flex items-center gap-1.5 flex-wrap flex-1">
                  {languagesList.map((lang) => (
                    <span
                      key={lang}
                      className="px-3 py-1 rounded-sm bg-emerald-50/80 text-emerald-800 font-bold text-xs border border-emerald-200/60 shadow-2xs"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {tagsList.length > 0 && (
              <div className="flex items-start gap-3">
                <span className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider w-24 pt-1">{$ui("Tags:")}</span>
                <div className="flex items-center gap-1.5 flex-wrap flex-1">
                  {tagsList.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-sm bg-muted text-foreground font-bold text-xs border border-border"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 4: Recruiter Evaluation Notes */}
      <div className="pt-5 border-t border-border">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-sm bg-primary" />
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest">{$ui("Recruiter Evaluation & Screening Notes")}</h3>
          </div>
          {!isEditingNotes && (
            <button
              onClick={() => setIsEditingNotes(true)}
              className="text-xs font-extrabold text-primary hover:underline cursor-pointer flex items-center gap-1"
            >
              <i className="ri-edit-line" />{$ui("Edit Notes")}</button>
          )}
        </div>

        {isEditingNotes ? (
          <div className="space-y-3">
            <textarea
              rows={4}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder={$ui("Candidate background, salary expectations, recruiter impressions...")}
              className="w-full p-4 bg-muted border border-border rounded-sm text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary leading-relaxed"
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
                className="px-4 py-1.5 text-xs font-bold bg-primary hover:bg-primary text-primary-foreground rounded-sm shadow-xs transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {savingNotes ? $ui("Saving...") : $ui("Save Notes")}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-muted rounded-sm border-l-4 border-primary border border-border text-xs text-foreground leading-relaxed whitespace-pre-wrap">
            {candidate.notes ? (
              candidate.notes
            ) : (
              <span className="text-muted-foreground italic">{$ui("No recruiter notes added yet. Click &ldquo;Edit Notes&rdquo; to add screening thoughts or impressions.")}</span>
            )}
          </div>
        )}
      </div>
    </>
  );
});
