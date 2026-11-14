import { getUiLocale } from "@/i18n/locale";
import type { Interview, CandidateApproval } from "../../../../types";
import type { BuEmployeeOption } from "../../../../services/candidateApprovalService";
import {
  formatInterviewEndTime,
  extractFeedbackFromInterviews,
  parseInterviewPanelFromNotes,
} from "../../../../utils/interviewPanelHelper";

type PanelItem = NonNullable<CandidateApproval["interview_panels"]>[number];

export function isMockName(name: string) {
  const lower = (name || "").trim().toLowerCase();
  return (
    !lower ||
    lower.includes("meas chhengseang") ||
    lower.includes("sun reasey") ||
    lower.includes("interviewer name") ||
    lower === "panel member" ||
    lower.startsWith("hr_ops")
  );
}

export function buildInvitedPanelMember(
  emp: BuEmployeeOption,
  interviews: Interview[],
  panels: PanelItem[]
): PanelItem[] {
  const matchingIv = interviews.find((iv) => {
    if (iv.interviewer_id === emp.id) return true;
    const { panelIds, panelMembers } = parseInterviewPanelFromNotes(iv.notes);
    if (panelIds.includes(emp.id)) return true;
    return panelMembers.some((m) => m.name.toLowerCase() === emp.name.toLowerCase());
  });

  const isCompleted = matchingIv
    ? matchingIv.status === "completed" || Boolean(matchingIv.feedback || matchingIv.score)
    : false;

  const dateFormatted = matchingIv
    ? formatInterviewEndTime(matchingIv.scheduled_at, matchingIv.duration_minutes || 60)
    : new Date().toLocaleDateString(getUiLocale("en-US"), {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }) + " 3:00PM";

  return [
    ...panels,
    {
      name: emp.name,
      date_time: dateFormatted,
      position: emp.role || emp.department || "Panel Member",
      signature: isCompleted ? "Signed" : "Verified",
    },
  ];
}

export function buildImportedInterviewPanels(
  interviews: Interview[],
  panels: PanelItem[],
  data: CandidateApproval
): CandidateApproval {
  const nextPanels = panels.filter((p) => !isMockName(p.name));

  for (const iv of interviews) {
    const isCompleted = iv.status === "completed" || Boolean(iv.feedback || iv.score);
    const endTimeFormatted = formatInterviewEndTime(iv.scheduled_at, iv.duration_minutes || 60);
    const signatureStatus = isCompleted ? "Signed" : "Verified";
    const { panelMembers } = parseInterviewPanelFromNotes(iv.notes);

    const membersToProcess =
      panelMembers.length > 0
        ? panelMembers.map((m) => ({ name: m.name, role: m.role || "Interviewer" }))
        : iv.employees
        ? [
            {
              name: `${iv.employees.last_name} ${iv.employees.first_name}`.trim(),
              role: iv.employees.role || iv.employees.department || "Hiring Manager",
            },
          ]
        : [];

    for (const m of membersToProcess) {
      if (!m.name) continue;
      const existingIdx = nextPanels.findIndex(
        (p) => p.name.trim().toLowerCase() === m.name.trim().toLowerCase()
      );

      const rawFb = (iv.feedback || "").toLowerCase();
      const cleanMName = m.name.trim().toLowerCase();
      const hasEvaluated =
        isCompleted &&
        (!rawFb.includes("[evaluation form:") ||
          rawFb.includes(`evaluator: ${cleanMName}`) ||
          rawFb.includes(cleanMName));

      const signatureVal = hasEvaluated ? "Signed" : signatureStatus;

      if (existingIdx >= 0) {
        nextPanels[existingIdx] = {
          ...nextPanels[existingIdx],
          date_time: endTimeFormatted,
          signature: hasEvaluated ? "Signed" : nextPanels[existingIdx].signature || "Verified",
          position: nextPanels[existingIdx].position || m.role,
        };
      } else {
        nextPanels.push({
          name: m.name,
          date_time: endTimeFormatted,
          position: m.role,
          signature: signatureVal,
        });
      }
    }
  }

  const feedbackSynthesis = extractFeedbackFromInterviews(interviews);
  return {
    ...data,
    interview_panels: nextPanels,
    strengths: feedbackSynthesis.strengths || data.strengths,
    improvement: feedbackSynthesis.improvement || data.improvement,
    overall_assessment: feedbackSynthesis.overallAssessment || data.overall_assessment,
  };
}
