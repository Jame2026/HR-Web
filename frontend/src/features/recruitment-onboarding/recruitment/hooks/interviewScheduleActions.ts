import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Interview, Candidate, Job } from "../types";
import { notifyInterviewScheduledOrCompleted } from "../services/notifications/recruitmentEventTriggers";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

const isUuid = (str?: string | null) =>
  !!str && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str);

export async function executeSaveInterview(params: {
  interviewForm: any;
  editingInterview: Interview | null;
  myEmployeeId?: string;
  actorName: string;
  candidates?: Candidate[];
  jobs?: Job[];
}): Promise<boolean> {
  const { interviewForm, editingInterview, myEmployeeId, actorName, candidates = [], jobs = [] } = params;

  if (!interviewForm.candidate_id || !interviewForm.scheduled_at) {
    toast(appUiText("Validation Error"), appUiText("Candidate and date/time are required."), "error");
    return false;
  }

  const dbType = ["video", "in-person", "phone"].includes(interviewForm.type)
    ? interviewForm.type
    : "video";

  const selectedInterviewerId = isUuid(interviewForm.interviewer_id)
    ? interviewForm.interviewer_id
    : isUuid(myEmployeeId)
    ? myEmployeeId
    : null;

  const payload = {
    candidate_id: interviewForm.candidate_id,
    scheduled_at: new Date(interviewForm.scheduled_at).toISOString(),
    duration_minutes: Number(interviewForm.duration_minutes) || 60,
    type: dbType,
    notes: interviewForm.notes || null,
    interviewer_id: selectedInterviewerId,
  };

  if (editingInterview) {
    await api.put(`/recruitment/interviews/${encodeURIComponent(editingInterview.id)}`, payload);
    toast(appUiText("Interview Updated"), appUiText("Interview details saved."), "success");
  } else {
    await api.post(`/recruitment/candidates/${encodeURIComponent(payload.candidate_id)}/interviews`, payload);
    toast(appUiText("Interview Scheduled"), appUiText("Interview scheduled successfully."), "success");
  }

  // Dual standing notification: Interviewer / Hiring Manager + Assigned Recruiter
  const matchedCand = candidates.find((c) => c.id === interviewForm.candidate_id);
  const matchedJob = jobs.find((j) => j.id === matchedCand?.job_posting_id);
  const recruiterId = matchedCand?.assigned_recruiter_id || null;
  const recruiterName = matchedCand?.assigned_recruiter
    ? formatKhmerFullName(matchedCand.assigned_recruiter)
    : null;

  const panelIds = interviewForm.interviewer_ids || (selectedInterviewerId ? [selectedInterviewerId] : []);
  const panelNames = interviewForm.interviewer_names || (interviewForm.interviewer_name ? [interviewForm.interviewer_name] : []);

  await notifyInterviewScheduledOrCompleted({
    isCompleted: false,
    candidateName: matchedCand?.full_name || "Candidate",
    candidateId: interviewForm.candidate_id,
    jobTitle: matchedJob?.title || matchedCand?.job_postings?.title || "Role",
    interviewType: dbType,
    actorName,
    scheduledAt: payload.scheduled_at,
    recruiterEmployeeId: recruiterId,
    recruiterName,
    interviewerEmployeeId: selectedInterviewerId,
    interviewerName: interviewForm.interviewer_name || null,
    interviewerEmployeeIds: panelIds,
    interviewerNames: panelNames,
  });

  return true;
}
