import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { Candidate, Interview, CandidateDocument } from "../../types";
import { STAGE_CONFIG } from "../../constants";
import { getStageInterview } from "../../constants/evidenceConfig";
import { notifyInterviewScheduledOrCompleted } from "../../services/notifications/recruitmentEventTriggers";
import { parseInterviewPanelFromNotes, isUserInvitedToInterview } from "../../utils/interviewPanelHelper";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

const isUuid = (value?: string | null) => Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));

interface UseCandidateDetailEvaluationProps {
  id: string | undefined;
  candidate: Candidate | null;
  interviews: Interview[];
  myEmployeeId?: string | null;
  actorName: string;
  roleName?: string;
  isAdminOrRecruiter: boolean;
  loadCandidate: (cid: string) => Promise<void>;
  setCandidate: React.Dispatch<React.SetStateAction<Candidate | null>>;
  setNewInterview: (data: any) => void;
  setScheduleModal: (open: boolean) => void;
}

export function useCandidateDetailEvaluation({
  id,
  candidate,
  interviews,
  myEmployeeId,
  actorName,
  roleName,
  isAdminOrRecruiter,
  loadCandidate,
  setCandidate,
  setNewInterview,
  setScheduleModal,
}: UseCandidateDetailEvaluationProps) {
  const [evaluationModalStage, setEvaluationModalStage] = useState<string | null>(null);
  const [submittingEvaluation, setSubmittingEvaluation] = useState(false);

  const handleSubmitInterviewEvaluation = useCallback(
    async (payload: {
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
    }) => {
      if (!id || !candidate) return;
      setSubmittingEvaluation(true);
      try {
        const stageLabel = STAGE_CONFIG[payload.stageKey]?.label || payload.stageKey;
        const compSummary = Object.entries(payload.competencies)
          .map(([k, v]) => `${k}: ${v}/5`)
          .join(", ");
        const recLabel =
          payload.recommendation === "strong_hire"
            ? "Strong Hire"
            : payload.recommendation === "advance"
            ? "Advance to Next Round"
            : payload.recommendation === "hold"
            ? "On Hold"
            : "Do Not Proceed";

        const formattedFeedback = [
          `[EVALUATION FORM: ${stageLabel}]`,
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

        const existingIv = payload.interviewId
          ? interviews.find((i) => i.id === payload.interviewId)
          : getStageInterview(payload.stageKey, interviews);

        const canFeedback = isUserInvitedToInterview({
          interview: existingIv,
          candidate,
          myEmployeeId,
          actorName,
          isAdminOrRecruiter,
        });

        if (!canFeedback) {
          toast(appUiText("Access Restricted"), appUiText("You can only feedback candidates that the recruiter invited you to interview."), "error");
          return;
        }

        const newEvidenceDoc: CandidateDocument = {
          name: `${stageLabel} - Evaluation Form`,
          url: `#evaluation-${payload.stageKey}`,
          size: 1024,
          type: "application/pdf",
          uploaded_at: new Date().toISOString(),
          stage_key: payload.stageKey,
          notes: `Score: ${payload.overallScore}/5 • Rec: ${recLabel} • Evaluator: ${payload.evaluatorName}`,
        };

        const existingDocs = (candidate.documents || []).filter((d) => d.stage_key !== payload.stageKey);
        const updatedDocs = [...existingDocs, newEvidenceDoc];

        await api.post(`/recruitment/candidates/${encodeURIComponent(id)}/evaluations`, {
          interviewId: existingIv?.id,
          interviewerId: existingIv?.interviewer_id || (isUuid(myEmployeeId) ? myEmployeeId : null),
          date: new Date(payload.date).toISOString(),
          score: payload.overallScore,
          feedback: formattedFeedback,
          notes: `[Stage: ${payload.stageKey}] Evaluation submitted by ${payload.evaluatorName}`,
          documents: updatedDocs,
        });

        setCandidate((prev) => (prev ? { ...prev, documents: updatedDocs } : prev));
        toast(appUiText("Evaluation Form Recorded"), appUiText("{{value0}} evaluation verified and attached to stage evidence.", { value0: (stageLabel) }), "success");

        logActivity({
          module: "hire",
          action: "updated",
          entityType: "candidate",
          entityId: id,
          actorName,
          actorRole: roleName || "Unknown",
          description: `Submitted ${stageLabel} evaluation form for ${candidate.full_name} (${recLabel})`,
        });

        // Notifications
        const panelInfo = existingIv?.notes ? parseInterviewPanelFromNotes(existingIv.notes) : null;
        const panelIds = panelInfo?.panelIds?.length ? panelInfo.panelIds : existingIv?.interviewer_id ? [existingIv.interviewer_id] : [];
        const panelNames = panelInfo?.panelMembers?.length
          ? panelInfo.panelMembers.map((m) => m.name)
          : existingIv?.employees
          ? [formatKhmerFullName(existingIv.employees)]
          : [payload.evaluatorName];

        await notifyInterviewScheduledOrCompleted({
          isCompleted: true,
          candidateName: candidate.full_name,
          candidateId: id,
          jobTitle: candidate.job_postings?.title || "Requisition",
          interviewType: existingIv?.type || "Interview",
          actorName: payload.evaluatorName || actorName,
          score: payload.overallScore,
          recruiterEmployeeId: candidate.assigned_recruiter_id || null,
          recruiterName: candidate.assigned_recruiter ? formatKhmerFullName(candidate.assigned_recruiter) : null,
          interviewerEmployeeId: existingIv?.interviewer_id || null,
          interviewerName: payload.evaluatorName || panelNames[0] || null,
          interviewerEmployeeIds: panelIds,
          interviewerNames: panelNames,
        });

        setEvaluationModalStage(null);
        await loadCandidate(id);
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to submit evaluation form"), "error");
      } finally {
        setSubmittingEvaluation(false);
      }
    },
    [id, candidate, interviews, myEmployeeId, actorName, roleName, isAdminOrRecruiter, loadCandidate, setCandidate]
  );

  const openScheduleStageModal = useCallback(
    (stageKey: string) => {
      setNewInterview({
        candidate_id: id || "",
        scheduled_at: "",
        duration_minutes: "60",
        type: "video",
        notes: `[Stage: ${stageKey}]`,
      });
      setScheduleModal(true);
    },
    [id, setNewInterview, setScheduleModal]
  );

  return {
    evaluationModalStage,
    setEvaluationModalStage,
    submittingEvaluation,
    handleSubmitInterviewEvaluation,
    openScheduleStageModal,
  };
}
