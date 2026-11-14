import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { useBranchScope } from "@/context/BranchContext";
import { usePermissions } from "@/features/auth";
import type { SearchableEmployee } from "@/features/employees-hr";
import { processSearchableEmployees } from "../utils/searchableEmployeeHelper";
import type { Job, Candidate, Interview, Branch, HiringRequest } from "../types";

export function useHireData() {
  const {
    isSuperAdmin,
    isBranchAdmin,
    effectiveBranchId,
    userBranchId,
    userBranchName,
    effectiveBranchName,
    targetBranch,
    isPartnerBranchBlocked,
    visibleBranches,
    isHrDivision,
    loading: branchLoading,
  } = useBranchScope();
  const { role, loading: permLoading } = usePermissions();

  const hasEnterpriseRecruitmentPermission = Boolean(
    isSuperAdmin ||
    role?.hiring_requests_hr_admin_approve ||
    role?.hiring_requests_hr_review ||
    role?.hiring_requests_chairman_approve ||
    isHrDivision
  );

  const isHrDivisionBranch = Boolean(
    /(^|\b)(hr|human\s*resources?|people|talent)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(effectiveBranchName || "") ||
    /(^|\b)(hr|human\s*resources?|people|talent)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(userBranchName || "")
  );

  const isAllBranches = !effectiveBranchId || effectiveBranchId === "all";
  const canViewCrossBranch = Boolean(
    isSuperAdmin ||
    (hasEnterpriseRecruitmentPermission && (isAllBranches || !effectiveBranchId || effectiveBranchId === userBranchId || isHrDivisionBranch))
  );

  const canHrReview = Boolean(isSuperAdmin || role?.hiring_requests_hr_review);
  const canHrAdminApprove = Boolean(isSuperAdmin || role?.hiring_requests_hr_admin_approve);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [hiringRequests, setHiringRequests] = useState<HiringRequest[]>([]);
  const [employees, setEmployees] = useState<SearchableEmployee[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (branchLoading || permLoading) return;
    if (isPartnerBranchBlocked || (!isSuperAdmin && !hasEnterpriseRecruitmentPermission && !targetBranch && !userBranchId)) {
      setJobs([]);
      setCandidates([]);
      setAllCandidates([]);
      setInterviews([]);
      setBranches([]);
      setHiringRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const isCrossBranchHR = canViewCrossBranch;
      const shouldScopeToBranch = !isCrossBranchHR && Boolean(targetBranch && !isHrDivisionBranch);

      const [rawJobs, rawCandidates, aggregate] = await Promise.all([
        api.get<Job[]>(`/recruitment/jobs${shouldScopeToBranch && targetBranch ? `?branchId=${encodeURIComponent(targetBranch)}` : ""}`),
        api.get<Candidate[]>(`/recruitment/candidates${shouldScopeToBranch && targetBranch ? `?branchId=${encodeURIComponent(targetBranch)}` : ""}`),
        api.get<any>(`/recruitment/hire-data${shouldScopeToBranch && targetBranch ? `?branchId=${encodeURIComponent(targetBranch)}` : ""}`),
      ]);
      const { interviews: i, branches: b, hiringRequests: hr, employees: empData, roleAssignments } = aggregate;

      const jobsList = rawJobs || [];
      const jobIds = new Set(jobsList.map((x) => x.id));

      const candidatesList = rawCandidates || [];
      const filteredCandidates = shouldScopeToBranch
        ? candidatesList.filter((cand) => !cand.job_posting_id || jobIds.has(cand.job_posting_id))
        : candidatesList;

      const candIds = new Set(filteredCandidates.map((x) => x.id));

      const filteredInterviews = ((i as Interview[]) || []).filter(
        (iv) => candIds.has(iv.candidate_id)
      );

      setJobs(jobsList);
      setCandidates(filteredCandidates);
      setAllCandidates(candidatesList);
      setInterviews(filteredInterviews);

      const allBranches = visibleBranches && visibleBranches.length > 0
        ? (visibleBranches as Branch[])
        : ((b as Branch[]) || []);

      const currentBranchId = targetBranch || effectiveBranchId;
      const scopedList = currentBranchId
        ? allBranches.filter((br) => br.id === currentBranchId || br.branch_id === currentBranchId)
        : allBranches;

      setBranches(!canViewCrossBranch && scopedList.length > 0 ? scopedList : allBranches);
      setHiringRequests((hr as HiringRequest[]) || []);

      const processedEmployees = processSearchableEmployees(empData as any[], roleAssignments as any[]);
      setEmployees(processedEmployees);
    } catch (err) {
      setJobs([]);
      setCandidates([]);
      setAllCandidates([]);
      console.error("Error loading hire data:", err);
      toast(appUiText("Error"), appUiText("Failed to load recruitment data"), "error");
    } finally {
      setLoading(false);
    }
  }, [
    branchLoading, permLoading, isPartnerBranchBlocked, targetBranch, effectiveBranchId,
    userBranchId, visibleBranches, canViewCrossBranch, hasEnterpriseRecruitmentPermission,
    isHrDivisionBranch, isSuperAdmin
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    isPartnerBranchBlocked,
    userBranchId,
    userBranchName,
    targetBranch,
    isHrDivisionScope: canViewCrossBranch,
    canViewCrossBranch,
    jobs,
    setJobs,
    candidates,
    setCandidates,
    allCandidates,
    interviews,
    setInterviews,
    branches,
    hiringRequests,
    setHiringRequests,
    employees,
    loading,
    loadData,
  };
}
