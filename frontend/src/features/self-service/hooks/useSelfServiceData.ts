import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { useUnreadNotifications } from "@/features/notifications-announcements";
import type { Employee } from "../types";
import { getSynchronousCurrentUserEmployee, getCurrentUserEmployee } from "@/services/currentUserEmployee";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { SELF_SERVICE_TABS } from "../constants";
import { recordTable } from "@/shared/api/recordTable";
import { asResult } from "@/shared/api/recordLookups";
import { fetchEmployeeById } from "@/features/employees-hr";
import { readSessionSnapshot, writeSessionSnapshot } from "@/shared/lib/sessionSnapshot";

const managerCache = new Map<string, string>();

type SummarySnapshot = { pendingLeaveCount: number; latestPayslip: any | null };

const summarySnapshotKey = (employeeId: string) => `summary:${employeeId}`;

function resolveSelfServiceTab(tab: string | null) {
  return !tab || tab === "checkin" || tab === "benefits" ? "attendance" : tab;
}

export function useSelfServiceData() {
  const { user } = useAuth();
  const { loading: permsLoading, can } = usePermissions();
  const { unreadCount } = useUnreadNotifications();
  const canRef = useRef(can);
  canRef.current = can;

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(
    () => (getSynchronousCurrentUserEmployee(user?.email) as unknown as Employee | null) || null
  );
  const [initialSummary] = useState(() =>
    selectedEmployee?.id ? readSessionSnapshot<SummarySnapshot>(summarySnapshotKey(selectedEmployee.id)) : undefined
  );
  const [activeTab, setActiveTabState] = useState(() => resolveSelfServiceTab(searchParams.get("tab")));

  const setActiveTab = useCallback(
    (tab: string) => {
      const nextTab = resolveSelfServiceTab(tab);
      setActiveTabState(nextTab);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", nextTab);
        return next;
      });
    },
    [setSearchParams]
  );

  const quickCheckIn = searchParams.get("quickCheckIn") === "1";
  const quickCheckOut = searchParams.get("quickCheckOut") === "1";
  const [loading, setLoading] = useState(() => !getSynchronousCurrentUserEmployee(user?.email));
  const [noOwnRecord, setNoOwnRecord] = useState(false);
  const [managerName, setManagerName] = useState<string>(
    () => (selectedEmployee?.reports_to && managerCache.get(selectedEmployee.reports_to)) || ""
  );

  const [todayAttendance] = useState<any | null>(null);
  const [pendingLeaveCount, setPendingLeaveCount] = useState(() => initialSummary?.pendingLeaveCount ?? 0);
  const [latestPayslip, setLatestPayslip] = useState<any | null>(() => initialSummary?.latestPayslip ?? null);
  const [activeOutsideWork] = useState<{ title: string; work_checked_in_at: string } | null>(null);

  useEffect(() => {
    const t = resolveSelfServiceTab(searchParams.get("tab"));
    if (t !== activeTab) setActiveTabState(t);
  }, [searchParams, activeTab]);

  useEffect(() => {
    if (permsLoading) return;
    if (!user?.email) { setLoading(false); return; }

    (async () => {
      const emp = (await getCurrentUserEmployee(user.email)) as unknown as Employee | null;

      if (emp) {
        setSelectedEmployee(emp);
        if (emp.reports_to) {
          if (managerCache.has(emp.reports_to)) {
            setManagerName(managerCache.get(emp.reports_to)!);
          } else {
            const { data: mgr } = await asResult(fetchEmployeeById(emp.reports_to));
            if (mgr) {
              const formatted = formatKhmerFullName(mgr);
              managerCache.set(emp.reports_to, formatted);
              setManagerName(formatted);
            }
          }
        }
      } else {
        setNoOwnRecord(true);
      }
      setLoading(false);
    })();
  }, [permsLoading, user?.email]);

  const inFlightSummaryPromise = useRef<Promise<any> | null>(null);
  const lastSummaryFetchRef = useRef<{ key: string; time: number }>({ key: "", time: 0 });

  useEffect(() => {
    if (!selectedEmployee?.id || !user?.id) return;
    const fetchKey = `${selectedEmployee.id}_${selectedEmployee.branch_id || ""}_${user.id}`;
    if (lastSummaryFetchRef.current.key === fetchKey && Date.now() - lastSummaryFetchRef.current.time < 10000) {
      return;
    }
    if (inFlightSummaryPromise.current) return;

    inFlightSummaryPromise.current = (async () => {
      try {
        const [leaveRes, payRes] = await Promise.all([
          api.get<any[]>(`/leaves?employeeId=${encodeURIComponent(selectedEmployee.id)}`),
          recordTable("payroll_records").select("*").eq("employee_id", selectedEmployee.id).order("month", { ascending: false }).limit(1).maybeSingle(),
        ]);
        const nextSummary: SummarySnapshot = {
          pendingLeaveCount: (leaveRes || []).filter((leave: any) => leave.status === "pending").length,
          latestPayslip: (payRes as any).data || null,
        };
        writeSessionSnapshot(summarySnapshotKey(selectedEmployee.id), nextSummary);
        setPendingLeaveCount(nextSummary.pendingLeaveCount);
        setLatestPayslip(nextSummary.latestPayslip);
        lastSummaryFetchRef.current = { key: fetchKey, time: Date.now() };
      } catch (error) {
        console.error("Failed to load self-service summary:", error);
      } finally {
        inFlightSummaryPromise.current = null;
      }
    })();
  }, [selectedEmployee?.id, selectedEmployee?.branch_id, user?.id]);

  const activeTabMeta = SELF_SERVICE_TABS.find((t) => t.id === activeTab) || SELF_SERVICE_TABS[0];

  return {
    selectedEmployee,
    activeTab,
    setActiveTab,
    quickCheckIn,
    quickCheckOut,
    loading,
    noOwnRecord,
    managerName,
    todayAttendance,
    pendingLeaveCount,
    latestPayslip,
    unreadCount,
    activeOutsideWork,
    activeTabMeta,
    user,
  };
}
