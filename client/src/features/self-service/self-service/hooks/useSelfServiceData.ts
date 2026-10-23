import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { todayYMD } from "@/lib/date";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import type { Employee } from "../types";
import { applyUserEmployeeFilter, isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";
import { SELF_SERVICE_TABS } from "../constants";

const managerCache = new Map<string, string>();

export function useSelfServiceData() {
  const { user } = useAuth();
  const { loading: permsLoading, can } = usePermissions();
  const canRef = useRef(can);
  canRef.current = can;

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [activeTab, setActiveTabState] = useState(searchParams.get("tab") || "checkin");

  const setActiveTab = useCallback(
    (tab: string) => {
      setActiveTabState(tab);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (tab === "checkin") {
          next.delete("tab");
        } else {
          next.set("tab", tab);
        }
        return next;
      });
    },
    [setSearchParams]
  );

  const quickCheckIn = searchParams.get("quickCheckIn") === "1";
  const quickCheckOut = searchParams.get("quickCheckOut") === "1";
  const [loading, setLoading] = useState(true);
  const [noOwnRecord, setNoOwnRecord] = useState(false);
  const [managerName, setManagerName] = useState<string>("");

  const [todayAttendance, setTodayAttendance] = useState<any | null>(null);
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0);
  const [latestPayslip, setLatestPayslip] = useState<any | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeOutsideWork, setActiveOutsideWork] = useState<{ title: string; work_checked_in_at: string } | null>(null);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t && t !== activeTab) setActiveTabState(t);
  }, [searchParams, activeTab]);

  useEffect(() => {
    if (permsLoading) return;
    if (!user?.email) { setLoading(false); return; }

    (async () => {
      const empQuery = applyUserEmployeeFilter(
        supabase
          .from("employees")
          .select("id, first_name, last_name, display_name, full_name, role, department, status, join_date, email, phone, avatar_url, reports_to, branch_id, branches(name)"),
        user.email
      );
      const { data: rows } = await empQuery
        .is("deleted_at", null)
        .limit(5);

      let emp: Employee | null = null;
      if (rows && rows.length > 0) {
        if (isPhoneSyntheticEmail(user.email)) {
          emp = (rows.find((r: any) => !r.email || isPhoneSyntheticEmail(r.email)) || rows[0]) as unknown as Employee;
        } else {
          emp = (rows.find((r: any) => r.email?.toLowerCase() === user.email.toLowerCase()) || rows[0]) as unknown as Employee;
        }
      }
      if (emp) {
        if (!emp.avatar_url && (user.user_metadata?.avatar_url || (user.user_metadata as any)?.picture)) {
          emp.avatar_url = user.user_metadata?.avatar_url || (user.user_metadata as any)?.picture;
        }
        setSelectedEmployee(emp);
        if (emp.reports_to) {
          if (managerCache.has(emp.reports_to)) {
            setManagerName(managerCache.get(emp.reports_to)!);
          } else {
            const { data: mgr } = await supabase
              .from("employees")
              .select("first_name, last_name, display_name, full_name")
              .eq("id", emp.reports_to)
              .maybeSingle();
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
  }, [permsLoading, user?.email, user?.user_metadata]);

  useEffect(() => {
    if (!selectedEmployee?.id || !user?.id) return;
    (async () => {
      const [leaveRes, payRes, notifRes] = await Promise.all([
        supabase.from("leave_requests").select("id", { count: "exact", head: true }).or(`employee_id.eq.${selectedEmployee.id}`).eq("status", "pending"),
        supabase.from("payroll_records").select("*").eq("employee_id", selectedEmployee.id).order("month", { ascending: false }).limit(1).maybeSingle(),
        canRef.current("notifications")
          ? supabase.from("notifications").select("id", { count: "exact", head: true }).or(`recipient_user_id.is.null,recipient_user_id.eq.${user.id}`).or(`branch_id.is.null,branch_id.eq.${selectedEmployee.branch_id}`).eq("is_read", false)
          : Promise.resolve({ count: 0 }),
      ]);
      setPendingLeaveCount((leaveRes as any).count || 0);
      setLatestPayslip((payRes as any).data || null);
      setUnreadCount((notifRes as any).count || 0);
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
