import { api } from "@/shared/lib/apiClient";
import type { Candidate, Interview, CandidateApproval } from "../types";
import { formatInterviewEndTime, extractFeedbackFromInterviews, parseInterviewPanelFromNotes } from "../utils/interviewPanelHelper";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { resolveSignatoryNamesForApproval } from "./candidateApprovalLookups";
import { resolveCandidateRequisitionDetails } from "./candidateApprovalRequisition";
import { initCandidateApproval } from "./candidateApprovalDefaults";
export async function fetchCandidateApproval(
  candidateId: string,
  candidate?: Candidate,
  interviews?: Interview[],
  actorName = "HR Operations"
): Promise<CandidateApproval> {
  const dynamicNames = await resolveSignatoryNamesForApproval(candidate?.job_postings?.branch_id);

  // Load the persisted approval through the authenticated recruitment API.
  try {
    const approval = await api.get<CandidateApproval | null>(`/recruitment/candidates/${encodeURIComponent(candidateId)}/approval`);
    if (approval) {
      let remote = approval;

      // Replace old static placeholder names on unsigned steps
      const staticPlaceholders = [
        "Ms. Meas Chhengseang", "Ms. Chea TiengChanvathna", "Mr. Chey Tola",
        "Phat Seign", "Mrs. Pin Phiroum", "James HI", "Sokkhoeurn Leng",
      ];
      const sigs = { ...remote.signatories };
      let changed = false;

      if (sigs.ceo && sigs.ceo.status !== "approved" && staticPlaceholders.includes(sigs.ceo.assigned_name)) {
        sigs.ceo.assigned_name = dynamicNames.ceo;
        changed = true;
      }
      if (sigs.hr_manager && sigs.hr_manager.status !== "approved" && staticPlaceholders.includes(sigs.hr_manager.assigned_name)) {
        sigs.hr_manager.assigned_name = dynamicNames.hr_manager;
        changed = true;
      }
      if (sigs.division_director && sigs.division_director.status !== "approved" && staticPlaceholders.includes(sigs.division_director.assigned_name)) {
        sigs.division_director.assigned_name = dynamicNames.division_director;
        changed = true;
      }

      if (changed) {
        remote = { ...remote, signatories: sigs };
      }

      // Update business_unit, department, and hiring_manager from requisition if currently generic
      const reqDetails = await resolveCandidateRequisitionDetails(candidate);
      let detailsChanged = false;

      const isGenericBu = !remote.business_unit || remote.business_unit === "Unique Noble Investment Co. Ltd.";
      const isGenericHm = !remote.hiring_manager || remote.hiring_manager === "Hiring Manager";
      const isGenericDept = !remote.department || remote.department === "HR & Operations";

      if (isGenericBu && reqDetails.businessUnit) {
        remote.business_unit = reqDetails.businessUnit;
        if (reqDetails.branchId) remote.branch_id = reqDetails.branchId;
        detailsChanged = true;
      }
      if (isGenericHm && reqDetails.hiringManager) {
        remote.hiring_manager = reqDetails.hiringManager;
        detailsChanged = true;
      }
      if (isGenericDept && reqDetails.department) {
        remote.department = reqDetails.department;
        detailsChanged = true;
      }

      // Automatically sync completed interview panels to "Signed" with interview end time
      let panelsChanged = false;
      let currentPanels = [...(remote.interview_panels || [])];

      // Automatically purge legacy placeholder/mock names from stored panels
      const isPlaceholderPanel = (name: string) => {
        const lower = (name || "").trim().toLowerCase();
        return (
          !lower ||
          lower.includes("meas chhengseang") ||
          lower.includes("interviewer name") ||
          lower.includes("sun reasey") ||
          lower === "panel member" ||
          lower.startsWith("hr_ops")
        );
      };
      const filteredPanels = currentPanels.filter((p) => !isPlaceholderPanel(p.name));
      if (filteredPanels.length !== currentPanels.length) {
        currentPanels = filteredPanels;
        panelsChanged = true;
      }

      if (interviews && interviews.length > 0) {
        const completedIvs = interviews.filter(
          (iv) => iv.status === "completed" || Boolean(iv.feedback || iv.score)
        );

        if (completedIvs.length > 0) {
          for (const iv of completedIvs) {
            const endTimeFormatted = formatInterviewEndTime(iv.scheduled_at, iv.duration_minutes || 60);
            const { panelMembers } = parseInterviewPanelFromNotes(iv.notes);

            const membersToSync: { name: string; role: string }[] =
              panelMembers.length > 0
                ? panelMembers.map((m) => ({ name: m.name, role: m.role || "Interviewer" }))
                : iv.employees
                ? [
                    {
                      name: formatKhmerFullName(iv.employees),
                      role: iv.employees.role || iv.employees.department || "Hiring Manager",
                    },
                  ]
                : [];

            for (const m of membersToSync) {
              const existingIdx = currentPanels.findIndex(
                (p) => p.name.trim().toLowerCase() === m.name.trim().toLowerCase()
              );

              const rawFb = (iv.feedback || "").toLowerCase();
              const cleanMName = m.name.trim().toLowerCase();
              const hasEvaluated =
                !rawFb.includes("[evaluation form:") ||
                rawFb.includes(`evaluator: ${cleanMName}`) ||
                rawFb.includes(cleanMName);

              const signatureVal = hasEvaluated ? "Signed" : "Verified";

              if (existingIdx >= 0) {
                if (hasEvaluated && currentPanels[existingIdx].signature !== "Signed") {
                  currentPanels[existingIdx] = {
                    ...currentPanels[existingIdx],
                    signature: "Signed",
                    date_time: endTimeFormatted,
                  };
                  panelsChanged = true;
                }
              } else {
                currentPanels.push({
                  name: m.name,
                  date_time: endTimeFormatted,
                  position: m.role || "Interviewer",
                  signature: signatureVal,
                });
                panelsChanged = true;
              }
            }
          }

          // Populate evaluator feedback into assessment if generic or empty
          const fbSynthesis = extractFeedbackFromInterviews(interviews);
          const isGenericAssessment =
            !remote.overall_assessment ||
            remote.overall_assessment.includes("Candidate performed exceptionally well across all interview stages");

          if (isGenericAssessment && fbSynthesis.overallAssessment) {
            remote.overall_assessment = fbSynthesis.overallAssessment;
            panelsChanged = true;
          }
          if (!remote.strengths && fbSynthesis.strengths) {
            remote.strengths = fbSynthesis.strengths;
            panelsChanged = true;
          }
          if (!remote.improvement && fbSynthesis.improvement) {
            remote.improvement = fbSynthesis.improvement;
            panelsChanged = true;
          }
        }
      }

      if (panelsChanged) {
        remote.interview_panels = currentPanels;
      }

      if (changed || detailsChanged || panelsChanged) {
        void api.put(`/recruitment/candidates/${encodeURIComponent(candidateId)}/approval`, {
            ...remote,
            signatories: sigs,
            business_unit: remote.business_unit,
            department: remote.department,
            hiring_manager: remote.hiring_manager,
            branch_id: remote.branch_id,
            interview_panels: remote.interview_panels,
            overall_assessment: remote.overall_assessment,
            strengths: remote.strengths,
            improvement: remote.improvement,
          }).catch((error) => console.warn("Could not update candidate approval", error));
      }
      return remote;
    }
  } catch (error) { console.warn("Could not fetch candidate approval", error); }

  // 2. Initialize fresh if candidate provided
  if (candidate) {
    const reqDetails = await resolveCandidateRequisitionDetails(candidate);
    const fresh = initCandidateApproval(candidate, interviews, actorName, dynamicNames, reqDetails);
    return api.put<CandidateApproval>(`/recruitment/candidates/${encodeURIComponent(candidateId)}/approval`, fresh);
  }

  throw new Error("Candidate record required to initialize approval");
}

