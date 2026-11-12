import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import type {
  BenefitEnrollment,
  BenefitPlan,
  Candidate,
  Employee,
  ExpenseRecord,
  ITAsset,
  ITTicket,
  JobPosting,
  LeaveRequest,
  OffboardingRequest,
  PayrollRecord,
} from "../types";

export function useAnalyticsData() {
  const { isSuperAdmin, effectiveBranchId, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [payroll, setPayroll] = useState<PayrollRecord[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [offboarding, setOffboarding] = useState<OffboardingRequest[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [itAssets, setItAssets] = useState<ITAsset[]>([]);
  const [itTickets, setItTickets] = useState<ITTicket[]>([]);
  const [benefitEnrollments, setBenefitEnrollments] = useState<BenefitEnrollment[]>([]);
  const [benefitPlans, setBenefitPlans] = useState<BenefitPlan[]>([]);

  const loadData = useCallback(async () => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setEmployees([]);
      setLeaveRequests([]);
      setPayroll([]);
      setJobs([]);
      setCandidates([]);
      setOffboarding([]);
      setExpenses([]);
      setItAssets([]);
      setItTickets([]);
      setBenefitEnrollments([]);
      setBenefitPlans([]);
      return;
    }

    try {
      const data = await api.get<any>(`/analytics/branch?branchId=${encodeURIComponent(targetBranch)}`);
      setEmployees((data.employees || []) as Employee[]);
      setLeaveRequests((data.leaveRequests || []) as LeaveRequest[]);
      setPayroll((data.payroll || []) as PayrollRecord[]);
      setJobs((data.jobs || []) as JobPosting[]);
      setCandidates((data.candidates || []) as Candidate[]);
      setOffboarding((data.offboarding || []) as OffboardingRequest[]);
      setExpenses((data.expenses || []) as ExpenseRecord[]);
      setItAssets((data.itAssets || []) as ITAsset[]);
      setItTickets((data.itTickets || []) as ITTicket[]);
      setBenefitEnrollments((data.benefitEnrollments || []) as BenefitEnrollment[]);
      setBenefitPlans((data.benefitPlans || []) as BenefitPlan[]);
    } catch (error) {
      console.error("Failed to load branch analytics:", error);
      setEmployees([]);
      setLeaveRequests([]);
      setPayroll([]);
      setJobs([]);
      setCandidates([]);
      setOffboarding([]);
      setExpenses([]);
      setItAssets([]);
      setItTickets([]);
      setBenefitEnrollments([]);
      setBenefitPlans([]);
    }
  }, [isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    loadData();
    if (isPartnerBranchBlocked || !targetBranch) return;
    const refreshTimer = window.setInterval(loadData, 60_000);
    return () => window.clearInterval(refreshTimer);
  }, [loadData, isPartnerBranchBlocked, targetBranch]);

  return {
    isSuperAdmin,
    effectiveBranchId,
    userBranchId,
    userBranchName,
    targetBranch,
    isPartnerBranchBlocked,
    employees,
    leaveRequests,
    payroll,
    jobs,
    candidates,
    offboarding,
    expenses,
    itAssets,
    itTickets,
    benefitEnrollments,
    benefitPlans,
  };
}
