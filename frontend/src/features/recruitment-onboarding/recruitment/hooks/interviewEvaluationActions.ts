import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Interview, Candidate, Job, CandidateDocument } from "../types";
import { notifyInterviewScheduledOrCompleted } from "../services/notifications/recruitmentEventTriggers";
import { parseInterviewPanelFromNotes, isUserInvitedToInterview } from "../utils/interviewPanelHelper";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

export async function executeSaveInterviewEvaluation(params: {
  payload: {
    stageKey: string;
    evaluatorName: string;
    date: string;
    overallScore: number;
    recommendation: "strong_hire" | "advance" | "hold" | "reject";
    competencies: Record<string, number>;
    strengths: string;
    concerns: string;
    notes: string;
    interviewId?: string;
  };
  actorName: string;
  myEmployeeId?: string | null;
  isAdminOrRecruiter?: boolean;
  candidates?: Candidate[];
  jobs?: Job[];
  interview?: Interview | null;
}): Promise<boolean> {
  const { payload, actorName, myEmployeeId, isAdminOrRecruiter, candidates = [], jobs = [], interview } = params;

  const targetInterviewId = payload.interviewId || interview?.id;
  if (!targetInterviewId) {
    throw new Error("No target interview identified to record evaluation.");
  }

  // Match candidate to check authorization and attach audit evidence document
  const candidateId = interview?.candidate_id;
  if (!candidateId) throw new Error("The interview is not linked to a candidate.");
  let matchedCand = candidates.find((c) => c.id === candidateId);
  if (!matchedCand && candidateId) {
    try {
      matchedCand = await api.get<Candidate>(`/recruitment/candidates/${candidateId}`);
    } catch { /* Candidate details may be hidden from interview-only users. */ }
  }

  // Enforce: Interviewer can feedback ONLY candidates that the recruiter invited them to interview
  const canFeedback = isUserInvitedToInterview({
    interview,
    candidate: matchedCand,
    myEmployeeId,
    actorName,
    isAdminOrRecruiter,
  });

  if (!canFeedback) {
    throw new Error("Access Restricted: You can only submit feedback for candidates you were invited to interview by the recruiter.");
  }

  const compSummary = Object.entries(payload.competencies || {})
    .map(([k, v]) => `${k}: ${v}/5`)
    .join(", ");

  const recLabel =
    {
      strong_hire: "Strong Hire",
      advance: "Advance to Next Round",
      hold: "On Hold / Re-evaluate",
      reject: "Do Not Proceed",
    }[payload.recommendation] || payload.recommendation;

  const stageMeta =
    {
      hr_interview: "Stage 4 • HR Interview",
      hiring_manager_interview: "Stage 5 • Technical Round",
      final_interview: "Stage 6 • Executive Round",
    }[payload.stageKey] || "Interview Evaluation";

  const formattedFeedback = [
    `[EVALUATION FORM: ${payload.stageKey.toUpperCase()}]`,
    `Evaluator: ${payload.evaluatorName}`,
    `Date: ${payload.date}`,
    `Recommendation: ${recLabel}`,
    `Score: ${payload.overallScore}/5`,
    `Competencies: ${compSummary}`,
    payload.strengths ? `Strengths: ${payload.strengths}` : null,
    payload.concerns ? `Concerns: ${payload.concerns}` : null,
    `Remarks: ${payload.notes}`,
  ]
    .filter(Boolean)
    .join("\n");

  // Merge multiple evaluators' feedback if panel has multiple interviewers
  const existingFeedback = interview?.feedback || "";
  let finalFeedback = formattedFeedback;
  let finalScore = payload.overallScore;

  if (existingFeedback.includes("[EVALUATION FORM:")) {
    const existingBlocks = existingFeedback
      .split(/\n\s*---\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean);
    const cleanCurrentEvaluator = payload.evaluatorName.trim().toLowerCase();

    // Preserve evaluations by other panelists, replace/update this evaluator's evaluation
    const otherBlocks = existingBlocks.filter((b) => {
      const evalLine = b.split("\n").find((l) => l.toLowerCase().startsWith("evaluator:"));
      if (!evalLine) return true;
      const evalName = evalLine.replace(/evaluator:\s*/i, "").trim().toLowerCase();
      return (
        evalName !== cleanCurrentEvaluator &&
        !evalName.includes(cleanCurrentEvaluator) &&
        !cleanCurrentEvaluator.includes(evalName)
      );
    });

    const allBlocks = [...otherBlocks, formattedFeedback];
    finalFeedback = allBlocks.join("\n\n---\n\n");

    // Average overall score across all submitted panelists
    const scores: number[] = [];
    allBlocks.forEach((b) => {
      const m = b.match(/Score:\s*(\d+(\.\d+)?)/);
      if (m) scores.push(parseFloat(m[1]));
    });
    if (scores.length > 0) {
      finalScore = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    }
  }

  let updatedDocs = matchedCand?.documents || [];
  const newEvidenceDoc: CandidateDocument = {
    name: `${stageMeta} - Evaluation Form`,
    url: `#evaluation-${payload.stageKey}`,
    size: 1024,
    type: "application/pdf",
    uploaded_at: new Date().toISOString(),
    stage_key: payload.stageKey,
    notes: `Score: ${payload.overallScore}/5 • Rec: ${recLabel} • Evaluator: ${payload.evaluatorName}`,
  };
  if (matchedCand) {
    const existingDocs = updatedDocs.filter((d) => d.stage_key !== payload.stageKey);
    updatedDocs = [...existingDocs, newEvidenceDoc];
  }

  await api.post(`/recruitment/candidates/${candidateId}/evaluations`, {
    interviewId: targetInterviewId,
    interviewerId: interview?.interviewer_id || myEmployeeId || null,
    date: new Date(payload.date).toISOString(),
    score: finalScore,
    feedback: finalFeedback,
    notes: payload.notes,
    ...(matchedCand ? { documents: updatedDocs } : {}),
    evidence: newEvidenceDoc,
  });
  if (matchedCand) matchedCand.documents = updatedDocs;

  toast(appUiText("Evaluation Form Recorded"), appUiText("{{value0}} verified and audit evidence attached.", { value0: (stageMeta) }), "success");

  // Notifications
  const matchedJob = jobs.find((j) => j.id === matchedCand?.job_posting_id);
  const recruiterId = matchedCand?.assigned_recruiter_id || null;
  const recruiterName = matchedCand?.assigned_recruiter
    ? formatKhmerFullName(matchedCand.assigned_recruiter)
    : null;

  const panelInfo = interview?.notes ? parseInterviewPanelFromNotes(interview.notes) : null;
  const panelNames = panelInfo?.panelMembers?.length
    ? panelInfo.panelMembers.map((m) => m.name)
    : interview?.employees
    ? [formatKhmerFullName(interview.employees)]
    : [payload.evaluatorName];

  const panelIds = panelInfo?.panelIds?.length
    ? panelInfo.panelIds
    : interview?.interviewer_id
    ? [interview.interviewer_id]
    : [];

  await notifyInterviewScheduledOrCompleted({
    isCompleted: true,
    candidateName: matchedCand?.full_name || interview?.candidates?.full_name || "Candidate",
    candidateId: matchedCand?.id || interview?.candidate_id || "",
    jobTitle: matchedJob?.title || interview?.candidates?.job_postings?.title || "Role",
    interviewType: interview?.type || "Interview",
    actorName: payload.evaluatorName || actorName,
    score: payload.overallScore,
    recruiterEmployeeId: recruiterId,
    recruiterName,
    interviewerEmployeeId: interview?.interviewer_id || null,
    interviewerName: payload.evaluatorName,
    interviewerEmployeeIds: panelIds,
    interviewerNames: panelNames,
  });

  return true;
}
