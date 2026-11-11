import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { LiveStats, HrKpiState, AttendanceBucket, HiringTrendItem, AnnouncementItem, DateRange } from "../types";
import { computeHrKpis, computeAttendanceBreakdown, computeHiringTrend } from "../dashboardUtils";

interface UseCompanyDashboardDataProps {
  userId?: string;
  isPartnerBranchBlocked: boolean;
  targetBranch: string | null;
  dateRange: DateRange;
}

const INITIAL_STATS: LiveStats = {
  branches: 0, employees: 0, activeEmployees: 0, onboardingPending: 0,
  leavePending: 0, payrollProcessed: 0, payrollTotal: 0, openJobs: 0,
  totalCandidates: 0, hiredThisMonth: 0, notificationsUnread: 0,
};

export function useCompanyDashboardData({
  userId,
  isPartnerBranchBlocked,
  targetBranch,
  dateRange,
}: UseCompanyDashboardDataProps) {
  const [stats, setStats] = useState<LiveStats>(INITIAL_STATS);
  const [employees, setEmployees] = useState<any[]>([]);
  const [onboarding, setOnboarding] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deptData, setDeptData] = useState<Record<string, number>>({});
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const [hrKpis, setHrKpis] = useState<HrKpiState>({
    attendanceRate: 0, avgHoursWorked: 0, lateRate: 0, trainingCompletionRate: 0,
    openDisciplinaryCases: 0, inProgressTrainings: 0, attendanceTrend: [],
  });
  const [attendanceData, setAttendanceData] = useState<AttendanceBucket[]>([]);
  const [hiringTrend, setHiringTrend] = useState<HiringTrendItem[]>([]);

  const loadAllData = useCallback(async () => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setEmployees([]); setOnboarding([]); setLeaveRequests([]);
      setJobs([]); setCandidates([]); setAnnouncements([]); setLoading(false); setRefreshing(false);
      return;
    }

    const branchId = targetBranch;
    const { from: fromDate, to: toDate } = dateRange;

    let dashboard: any;
    try {
      dashboard = await api.get<any>(`/dashboard/company?branchId=${encodeURIComponent(branchId)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`);
    } catch {
      // Keep the dashboard usable when its aggregate endpoint is unavailable.
      setStats(INITIAL_STATS);
      setEmployees([]); setOnboarding([]); setLeaveRequests([]); setNotifications([]);
      setJobs([]); setCandidates([]); setAnnouncements([]); setDeptData({});
      setHrKpis({
        attendanceRate: 0, avgHoursWorked: 0, lateRate: 0, trainingCompletionRate: 0,
        openDisciplinaryCases: 0, inProgressTrainings: 0, attendanceTrend: [],
      });
      setAttendanceData([]); setHiringTrend([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    const { branches: b, employees: e, onboarding: ob, leaveRequests: lr, notifications: nt, jobs: j,
      candidates: c, announcements: announcementsData, attendance: attData, training: trainEnroll,
      disciplinary: discData, offboarding: offData } = dashboard;

    const empList = e || [];
    const empIdSet = new Set(empList.map((emp: any) => emp.id));
    const filteredLr = (lr || []).filter((x: any) => x.employees?.branch_id === branchId || empIdSet.has(x.employee_id));
    const filteredAtt = (attData || []).filter((a: any) => a.employees?.branch_id === branchId || empIdSet.has(a.employee_id));
    const filteredOb = (ob || []).filter((o: any) => o.employees?.branch_id === branchId || empIdSet.has(o.employee_id));
    const filteredCand = (c || []).filter((cand: any) => !cand.job_postings?.branch_id || cand.job_postings?.branch_id === branchId);
    const filteredTrain = (trainEnroll || []).filter((t: any) => !t.employees?.branch_id || t.employees?.branch_id === branchId || empIdSet.has(t.employee_id));
    const filteredOff = (offData || []).filter((o: any) => !o.employees?.branch_id || o.employees?.branch_id === branchId || empIdSet.has(o.employee_id));

    setHrKpis(computeHrKpis(filteredAtt, filteredTrain, discData || [], empList, filteredLr));
    setAttendanceData(computeAttendanceBreakdown(filteredAtt, dateRange.from, dateRange.to, empList, filteredLr));
    setHiringTrend(computeHiringTrend(empList, filteredOff));
    setAnnouncements((announcementsData as unknown as AnnouncementItem[]) || []);

    const depts = empList.reduce((acc: Record<string, number>, x: any) => {
      const raw = (x.department || "Unassigned").trim();
      const lower = raw.toLowerCase();
      let normalized = raw;
      if (lower === "production") normalized = "Production";
      else if (lower === "it" || lower === "i.t.") normalized = "IT";
      else if (lower === "hr" || lower === "h.r.") normalized = "HR";
      else if (lower === "accounting and finance" || lower === "accounting & finance" || lower === "finance") normalized = "Accounting & Finance";
      else if (lower === "management") normalized = "Management";
      else if (lower === "sales") normalized = "Sales";
      else if (lower === "operations") normalized = "Operations";
      else if (lower === "green zone") normalized = "Green Zone";
      else if (raw === raw.toUpperCase() && raw.length > 3) {
        normalized = raw.charAt(0) + raw.slice(1).toLowerCase();
      }
      acc[normalized] = (acc[normalized] || 0) + 1;
      return acc;
    }, {});

    setStats({
      branches: b?.length || 0,
      employees: empList.length,
      activeEmployees: empList.filter((x: any) => x.status === "active").length,
      onboardingPending: filteredOb.length,
      leavePending: filteredLr.filter((x: any) => x.status === "pending").length,
      payrollProcessed: 0,
      payrollTotal: 0,
      openJobs: (j || []).filter((x: any) => x.status === "active").length,
      totalCandidates: filteredCand.length,
      hiredThisMonth: filteredCand.filter((x: any) => x.stage === "hired").length,
      notificationsUnread: nt?.length || 0,
    });

    setEmployees(empList);
    setOnboarding(filteredOb);
    setLeaveRequests(filteredLr.slice(0, 5));
    setNotifications(nt || []);
    setJobs(j || []);
    setCandidates(filteredCand);
    setDeptData(depts);
    setLastUpdated(new Date());
    setLoading(false);
  }, [isPartnerBranchBlocked, targetBranch, dateRange]);

  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  }, [refreshing, loadAllData]);

  // Effect 1: Reload data whenever the user / branch / dateRange changes.
  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Dashboard data is refreshed by polling so it works without Supabase Realtime.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const refresh = () => { if (!document.hidden) void loadAllData(); };
    const start = () => {
      if (timer) clearInterval(timer);
      timer = setInterval(refresh, 30000);
    };
    const onVisibility = () => { if (document.hidden) { if (timer) clearInterval(timer); timer = null; } else { refresh(); start(); } };
    document.addEventListener("visibilitychange", onVisibility);
    start();
    return () => { if (timer) clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [loadAllData]);

  return {
    stats,
    employees,
    onboarding,
    leaveRequests,
    notifications,
    jobs,
    candidates,
    announcements,
    loading,
    refreshing,
    deptData,
    lastUpdated,
    hrKpis,
    attendanceData,
    hiringTrend,
    handleRefresh,
  };
}
