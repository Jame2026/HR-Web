import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { NewCandidateFormState } from "../types";
import { uploadCandidateFiles } from "./candidateUploadHelpers";

export async function executeMergeCandidate(
  existingCandidateId: string,
  candidateForm: NewCandidateFormState,
  candidateFiles: File[] = []
): Promise<boolean> {
  try {
    const newDocs = await uploadCandidateFiles(candidateFiles, existingCandidateId);
    const parseArray = (value: string) => value ? value.split(/[,;\n]+/).map((part) => part.trim()).filter(Boolean) : [];
    const salary = candidateForm.expected_salary ? Number(candidateForm.expected_salary) : null;
    if (salary !== null && (!Number.isFinite(salary) || salary < 0)) throw new Error("Expected salary must be a non-negative number");
    await api.put(`/recruitment/candidates/${existingCandidateId}/profile`, {
      full_name: candidateForm.full_name.trim(),
      email: candidateForm.email.trim(),
      phone: candidateForm.phone || null,
      location: candidateForm.location || null,
      education: candidateForm.education || null,
      work_experience: candidateForm.work_experience || null,
      skills: parseArray(candidateForm.skills),
      languages: parseArray(candidateForm.languages),
      expected_salary: salary,
      notice_period: candidateForm.notice_period || null,
      assigned_recruiter_id: candidateForm.assigned_recruiter_id || null,
      tags: parseArray(candidateForm.tags),
      source: candidateForm.source || null,
      notes: candidateForm.notes || null,
      documents: newDocs,
    });
    if (candidateForm.job_posting_id) {
      await api.post(`/recruitment/candidates/${existingCandidateId}/applications`, {
        job_posting_id: candidateForm.job_posting_id,
        source: candidateForm.source || null,
        notes: candidateForm.notes || null,
      });
    }
    toast(appUiText("Merged"), appUiText("Candidate record updated."), "success");
    return true;
  } catch (err: any) {
    toast(appUiText("Error"), err.message || appUiText("Failed to merge candidate."), "error");
    return false;
  }
}
