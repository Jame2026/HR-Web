import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Job } from "../types";

const createKeys = new WeakMap<object, string>();

export async function executeSaveJob(
  jobForm: any,
  editingJob: Job | null,
  branches: any[]
): Promise<boolean> {
  if (!jobForm.title || !jobForm.department) {
    toast(appUiText("Validation Error"), appUiText("Title and department are required."), "error");
    return false;
  }

  const salaryMin = jobForm.salary_min === "" || jobForm.salary_min == null ? null : Number(jobForm.salary_min);
  const salaryMax = jobForm.salary_max === "" || jobForm.salary_max == null ? null : Number(jobForm.salary_max);
  if ([salaryMin, salaryMax].some((value) => value !== null && (!Number.isFinite(value) || value < 0))) {
    toast(appUiText("Validation Error"), appUiText("Salary values must be valid non-negative numbers."), "error");
    return false;
  }
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) {
    toast(appUiText("Validation Error"), appUiText("Minimum salary cannot exceed maximum salary."), "error");
    return false;
  }

  const isSite = jobForm.branch_id && jobForm.branch_id.startsWith("site:");
  const siteObj = isSite ? branches.find((b: any) => b.id === jobForm.branch_id) : null;
  const branchId = isSite ? siteObj?.branch_id : (jobForm.branch_id || null);
  const resolvedLocation = isSite ? siteObj?.name : jobForm.location;

  const payload = {
    title: jobForm.title,
    department: jobForm.department,
    branch_id: branchId,
    description: jobForm.description || null,
    location: resolvedLocation || null,
    salary_min: salaryMin,
    salary_max: salaryMax,
    type: jobForm.type,
    closing_date: jobForm.closing_date || null,
  };

  if (editingJob) {
    await api.put(`/recruitment/jobs/${editingJob.id}`, payload);
    toast(appUiText("Job Updated"), appUiText("\"{{value0}}\" saved.", { value0: (jobForm.title) }), "success");
  } else {
    const key = createKeys.get(jobForm) || crypto.randomUUID();
    createKeys.set(jobForm, key);
    await api.post("/recruitment/jobs", payload, { headers: { "Idempotency-Key": key } });
    toast(appUiText("Job Posted"), appUiText("\"{{value0}}\" is now open.", { value0: (jobForm.title) }), "success");
  }

  return true;
}
