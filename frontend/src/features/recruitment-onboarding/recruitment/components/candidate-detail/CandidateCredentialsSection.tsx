import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useEffect, useMemo } from "react";
import type { Candidate } from "../../types";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { parseCredentialList } from "./candidateInfoUtils";
import { CredentialColumn } from "./CredentialColumn";
import { CredentialEditorForm } from "./CredentialEditorForm";

interface CandidateCredentialsSectionProps {
  candidate: Candidate;
}

export const CandidateCredentialsSection = memo(function CandidateCredentialsSection({
  candidate,
}: CandidateCredentialsSectionProps) {
  const $ui = useAppUiText();
  const [isEditingCredentials, setIsEditingCredentials] = useState(false);
  const [eduValue, setEduValue] = useState(candidate.education || "");
  const [expValue, setExpValue] = useState(candidate.work_experience || "");
  const [savingCredentials, setSavingCredentials] = useState(false);

  useEffect(() => {
    setEduValue(candidate.education || "");
    setExpValue(candidate.work_experience || "");
  }, [candidate.education, candidate.work_experience]);

  const parsedEducation = useMemo(() => parseCredentialList(candidate.education, "education"), [candidate.education]);
  const parsedExperience = useMemo(() => parseCredentialList(candidate.work_experience, "experience"), [candidate.work_experience]);

  const hasEducation = parsedEducation.length > 0;
  const hasExperience = parsedExperience.length > 0;

  const handleSaveCredentials = async () => {
    setSavingCredentials(true);
    try {
      await api.put(`/recruitment/candidates/${candidate.id}/profile`, {
        education: eduValue.trim() || null,
        work_experience: expValue.trim() || null,
      });
      candidate.education = eduValue.trim() || null;
      candidate.work_experience = expValue.trim() || null;
      setIsEditingCredentials(false);
      toast(appUiText("Credentials Saved"), appUiText("Education and experience updated successfully."), "success");
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to save credentials"), "error");
    } finally {
      setSavingCredentials(false);
    }
  };

  const handleAutoClean = () => {
    const cleanEdu = parseCredentialList(eduValue, "education")
      .map((item) => `${item.title}${item.organization ? ` – ${item.organization}` : ""}${item.dateRange ? ` (${item.dateRange})` : ""}`)
      .join("\n");
    const cleanExp = parseCredentialList(expValue, "experience")
      .map((item) => `${item.title}${item.organization ? ` – ${item.organization}` : ""}${item.dateRange ? ` (${item.dateRange})` : ""}`)
      .join("\n");
    if (cleanEdu) setEduValue(cleanEdu);
    if (cleanExp) setExpValue(cleanExp);
    toast(appUiText("Auto-Formatted"), appUiText("Cleaned raw text into structured items."), "info");
  };

  return (
    <div className="pt-6 border-t border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2 h-2 rounded-sm bg-indigo-600" />
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest">
              {hasEducation && !hasExperience
                ? $ui("Academic Qualifications")
                : !hasEducation && hasExperience
                ? $ui("Career & Professional Experience")
                : $ui("Academic Qualifications & Career History")}
            </h3>
            {hasEducation && !hasExperience && (
              <span className="px-2.5 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/80 inline-flex items-center gap-1">
                <i className="ri-user-smile-line" />{$ui("Fresh Graduate / Entry Level")}</span>
            )}
          </div>
          <p className="text-[12px] text-muted-foreground font-medium mt-0.5">
            {hasEducation && !hasExperience
              ? $ui("Candidate educational background & credentials")
              : !hasEducation && hasExperience
              ? $ui("Verified employment and commercial career history")
              : $ui("Structured background track extracted from candidate resume & CV submissions")}
          </p>
        </div>

        {!isEditingCredentials ? (
          <button
            type="button"
            onClick={() => {
              setEduValue(candidate.education || "");
              setExpValue(candidate.work_experience || "");
              setIsEditingCredentials(true);
            }}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-sm bg-muted hover:bg-accent text-primary border border-border text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs"
          >
            <i className="ri-edit-line text-sm" />
            <span>{$ui("Edit Credentials")}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditingCredentials(false)}
              className="px-3 py-1.5 text-xs font-bold text-muted-foreground hover:bg-accent rounded-sm cursor-pointer transition-colors"
            >{$ui("Cancel")}</button>
            <button
              type="button"
              disabled={savingCredentials}
              onClick={handleSaveCredentials}
              className="px-4 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-sm cursor-pointer flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50"
            >
              {savingCredentials ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-sm animate-spin" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-check-line font-bold" />
                  <span>{$ui("Save Changes")}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {isEditingCredentials ? (
        <CredentialEditorForm
          eduValue={eduValue}
          expValue={expValue}
          onEduChange={setEduValue}
          onExpChange={setExpValue}
          onAutoClean={handleAutoClean}
        />
      ) : !hasEducation && !hasExperience ? (
        <div className="py-10 text-center bg-muted rounded-sm border border-dashed border-border p-6 space-y-2">
          <div className="w-10 h-10 rounded-sm bg-muted text-muted-foreground flex items-center justify-center mx-auto text-lg">
            <i className="ri-profile-line" />
          </div>
          <p className="text-xs font-bold text-foreground">{$ui("No background credentials recorded yet")}</p>
          <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">{$ui("Upload candidate resume/CV or click &ldquo;Edit Credentials&rdquo; above to record education and work history.")}</p>
        </div>
      ) : (
        <div className={`grid gap-6 ${hasEducation && hasExperience ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"}`}>
          {hasEducation && (
            <CredentialColumn
              title={$ui("Education & Degrees")}
              badge="Academic"
              icon="ri-graduation-cap-line"
              colorTheme="purple"
              items={parsedEducation}
            />
          )}
          {hasExperience && (
            <CredentialColumn
              title={$ui("Work & Career History")}
              badge="Employment"
              icon="ri-briefcase-line"
              colorTheme="blue"
              items={parsedExperience}
            />
          )}
        </div>
      )}
    </div>
  );
});
