import { api } from "@/shared/lib/apiClient";
import { getDefaultRecruiter } from "../services/notifications/recruitmentRecipients";
import { notifyHiringRequestCreated } from "../utils/hiringRequestNotificationHelper";
import type { NewHiringRequestFormState, Branch } from "../types";

export interface SubmitHiringRequestParams {
  requestForm: NewHiringRequestFormState;
  actorName: string;
  actorRole: string;
  userBranchId?: string | null;
  userBranchName?: string | null;
  branches: Branch[];
}

export async function submitHiringRequest(params: SubmitHiringRequestParams) {
  const {
    requestForm,
    actorName,
    actorRole,
    userBranchId,
    userBranchName,
    branches,
  } = params;

  const selectedBranchObj = branches.find((b) => b.id === requestForm.branch_id);
  const resolvedBranchId = selectedBranchObj?.is_site
    ? selectedBranchObj.branch_id || null
    : requestForm.branch_id || userBranchId || null;

  let assignedRecruiterId = requestForm.assigned_recruiter_id || null;
  let assignedRecruiterName = requestForm.assigned_recruiter_name || null;

  if (!assignedRecruiterId) {
    const defaultRec = await getDefaultRecruiter();
    if (defaultRec) {
      assignedRecruiterId = defaultRec.id;
      assignedRecruiterName = defaultRec.name;
    }
  }

  const branchName = selectedBranchObj?.name || userBranchName || "Headquarters";

  const payload = {
    title: (requestForm.title || requestForm.position || "").trim(),
    department: requestForm.department.trim(),
    division: requestForm.division?.trim() || null,
    company: requestForm.company?.trim() || "UNI",
    business_unit: requestForm.business_unit?.trim() || userBranchName || selectedBranchObj?.name || null,
    site: requestForm.site?.trim() || (selectedBranchObj?.is_site ? selectedBranchObj.name : null),
    branch_id: resolvedBranchId,
    position_type: requestForm.position_type || "new",
    replacement_for_id: requestForm.position_type === "replacement" ? requestForm.replacement_for_id || null : null,
    replacement_for_name: requestForm.position_type === "replacement" ? requestForm.replacement_for_name || null : null,
    location: requestForm.location?.trim() || null,
    target_joining_date: requestForm.target_joining_date || null,
    job_description: requestForm.job_description?.trim() || (requestForm.jd_summary ? `${requestForm.jd_summary}\n\nKey Responsibilities:\n${requestForm.jd_responsibilities || ''}\n\nRequirements:\n${requestForm.jd_requirements || ''}\n\nQualifications:\n${requestForm.jd_qualifications || ''}${requestForm.years_of_experience ? `\n\nExperience: ${requestForm.years_of_experience} · ${requestForm.experience_description || ''}` : ''}${requestForm.team_supervision ? `\n\nTeam/Supervision: ${requestForm.team_supervision}` : ''}` : null),
    jd_summary: requestForm.jd_summary?.trim() || null,
    jd_responsibilities: requestForm.jd_responsibilities?.trim() || null,
    jd_requirements: requestForm.jd_requirements?.trim() || null,
    jd_qualifications: requestForm.jd_qualifications?.trim() || null,
    jd_reporting_line: requestForm.jd_reporting_line?.trim() || null,
    jd_template_id: requestForm.jd_template_id || null,
    hiring_manager_id: requestForm.hiring_manager_id || null,
    hiring_manager_name: requestForm.hiring_manager_name?.trim() || null,
    assigned_recruiter_id: assignedRecruiterId,
    headcount: Number(requestForm.headcount) || 1,
    employment_type: requestForm.employment_type || requestForm.employee_type || "FULL-TIME",
    employee_level: requestForm.employee_level?.trim() || null,
    contract_type: requestForm.contract_type?.trim() || null,
    salary_min: Number(requestForm.salary_min) || null,
    salary_max: Number(requestForm.salary_max) || null,
    justification: requestForm.justification.trim() || null,
    urgency: requestForm.urgency,
  };

  const data = await api.post<Record<string, any>>("/recruitment/hiring-requests", payload);
  const isBuCeoAdmin = data.status === "pending_hr_review";
  assignedRecruiterId = data.assigned_recruiter_id || null;
  assignedRecruiterName = data.assigned_recruiter_name || null;

  const effectiveBranchName = data?.branches?.name || branchName;
  const reqCode = data?.requisition_id ? `[${data.requisition_id}] ` : "";

  await notifyHiringRequestCreated({
    data,
    payload,
    reqCode,
    effectiveBranchName,
    isBuCeoAdmin,
    actorName,
    actorRole,
    assignedRecruiterId,
    assignedRecruiterName,
    resolvedBranchId,
  });

  return { data, reqCode, branchName: effectiveBranchName, isBuCeoAdmin };
}
