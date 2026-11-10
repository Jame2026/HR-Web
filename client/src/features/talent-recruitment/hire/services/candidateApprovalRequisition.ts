import { api } from "@/shared/lib/apiClient";
import type { Candidate } from "../types";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";

export async function resolveCandidateRequisitionDetails(
  candidate?: Candidate | null
): Promise<{
  businessUnit: string;
  department: string;
  hiringManager: string;
  currentSalary: string;
  expectationSalary: string;
  noticePeriod: string;
  positionApplied: string;
  branchId: string | null;
}> {
  let businessUnit = "";
  let department = "";
  let hiringManager = "";
  let currentSalary = "";
  let expectationSalary = "";
  let noticePeriod = candidate?.notice_period || "1 Month";
  let positionApplied = candidate?.job_postings?.title || "";
  let branchId = candidate?.job_postings?.branch_id || null;

  const jobId = candidate?.job_posting_id || candidate?.job_postings?.id;

  try {
    let req: any = null;
    let job: any = candidate?.job_postings || null;

    if (jobId) {
      const context = await api.get<any>(`/recruitment/jobs/${encodeURIComponent(jobId)}/approval-context`);
      req = context.request;
      if (context.job) job = context.job;
    }

    if (req) {
      businessUnit = req.branches?.name || "";
      branchId = branchId || req.branch_id || req.branches?.id || null;
      department = req.department || "";
      hiringManager = req.hiring_manager_name || req.requested_by_name || req.branches?.manager_name || "";
      if (req.salary_min) currentSalary = `$${req.salary_min.toLocaleString()}`;
      if (req.salary_max) expectationSalary = `$${req.salary_max.toLocaleString()}`;
      if (!positionApplied && req.title) positionApplied = req.title;
    }

    if (!businessUnit && job?.branches?.name) {
      businessUnit = job.branches.name;
    }
    if (!branchId && job?.branch_id) {
      branchId = job.branch_id;
    }
    if (!department && job?.department) {
      department = job.department;
    }
    if (!hiringManager) {
      hiringManager =
        candidate?.assigned_recruiter
          ? formatKhmerFullName(candidate.assigned_recruiter)
          : job?.branches?.manager_name || "";
    }
    if (!currentSalary && job?.salary_min) {
      currentSalary = `$${job.salary_min.toLocaleString()}`;
    }
    if (!expectationSalary && (candidate?.expected_salary || job?.salary_max)) {
      const salaryValue = candidate?.expected_salary ?? job?.salary_max ?? 0;
      expectationSalary = `$${salaryValue.toLocaleString()}`;
    }
  } catch (err) {
    console.warn("Could not resolve requisition details for candidate approval:", err);
  }

  return {
    businessUnit: businessUnit || "",
    department: department || "",
    hiringManager: hiringManager || "",
    currentSalary: currentSalary || "",
    expectationSalary: expectationSalary || "",
    noticePeriod: noticePeriod || "",
    positionApplied: positionApplied || "",
    branchId,
  };
}

