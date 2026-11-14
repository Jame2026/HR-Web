import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Candidate, Job, CandidateDocument, NewCandidateFormState } from "../types";
import { notifyNewCandidateApplication } from "../services/notifications/recruitmentEventTriggers";
import { uploadCandidateFiles } from "./candidateUploadHelpers";

type SaveAttempt = { key: string; candidateId?: string; notified: boolean; uploads: Map<File, { document: CandidateDocument; attached: boolean }> };
// Preserve registration and upload intent when the same form is retried after a partial/network failure.
const attempts = new WeakMap<object, SaveAttempt>();

export async function executeSaveCandidate(params: {
  candidateForm: NewCandidateFormState;
  editingCandidate: Candidate | null;
  filesToUpload?: File[] | File | null;
  jobs: Job[];
}): Promise<boolean> {
  const { candidateForm, editingCandidate, filesToUpload, jobs } = params;
  if (!candidateForm.full_name || !candidateForm.email || !candidateForm.job_posting_id) {
    toast(appUiText("Validation Error"), appUiText("Name, email, and job are required."), "error");
    return false;
  }
  const salary = candidateForm.expected_salary ? Number(candidateForm.expected_salary) : null;
  if (salary !== null && (!Number.isFinite(salary) || salary < 0)) {
    toast(appUiText("Validation Error"), appUiText("Expected salary must be a non-negative number."), "error");
    return false;
  }
  const parseArray = (value?: string) => value ? value.split(/[,;\n]+/).map((part) => part.trim()).filter(Boolean) : [];
  const payload = {
    full_name: candidateForm.full_name, email: candidateForm.email,
    phone: candidateForm.phone || null, location: candidateForm.location || null,
    education: candidateForm.education || null, work_experience: candidateForm.work_experience || null,
    skills: parseArray(candidateForm.skills), languages: parseArray(candidateForm.languages),
    expected_salary: salary, notice_period: candidateForm.notice_period || null,
    assigned_recruiter_id: candidateForm.assigned_recruiter_id || null, tags: parseArray(candidateForm.tags),
    job_posting_id: candidateForm.job_posting_id, source: candidateForm.source, notes: candidateForm.notes || null,
  };
  let attempt = attempts.get(candidateForm);
  if (!attempt) {
    attempt = { key: crypto.randomUUID(), notified: false, uploads: new Map() };
    attempts.set(candidateForm, attempt);
  }
  let candidateId = editingCandidate?.id || attempt.candidateId;
  if (candidateId) {
    await api.put(`/recruitment/candidates/${candidateId}/profile`, payload);
  } else {
    const created = await api.post<Candidate>("/recruitment/candidates", payload, { headers: { "Idempotency-Key": attempt.key } });
    candidateId = created.id;
    attempt.candidateId = created.id;
  }

  const files = Array.isArray(filesToUpload) ? filesToUpload : filesToUpload ? [filesToUpload] : [];
  try {
    for (const file of files) {
      let upload = attempt.uploads.get(file);
      if (!upload) {
        const [document] = await uploadCandidateFiles([file], candidateId);
        upload = { document, attached: false };
        attempt.uploads.set(file, upload);
      }
      if (!upload.attached) {
        const doc = upload.document;
        await api.post(`/recruitment/candidates/${candidateId}/documents`, { name: doc.name, url: doc.url, size: doc.size ?? file.size, type: doc.type || file.type || "application/octet-stream" });
        upload.attached = true;
      }
    }
  } catch {
    throw new Error("Candidate saved, but some files could not be attached. Retry without changing the form to finish uploading.");
  }
  if (!editingCandidate && !attempt.notified) {
    const job = jobs.find((item) => item.id === candidateForm.job_posting_id);
    await notifyNewCandidateApplication({ candidateName: candidateForm.full_name, candidateId,
      jobTitle: job?.title || "Open Position", source: candidateForm.source,
      recruiterEmployeeId: candidateForm.assigned_recruiter_id || null, branchId: job?.branch_id || null,
    }).catch((error) => console.error("Candidate saved but notification failed:", error));
    attempt.notified = true;
  }
  toast(editingCandidate ? appUiText("Candidate Profile Updated") : appUiText("Candidate Created"), appUiText("\"{{value0}}\" saved.", { value0: (candidateForm.full_name) }), "success");
  return true;
}
