import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { UnityApp, AppAccess, AppUsageLog, Employee } from "../types";

export function useUnityApps() {
  const [apps, setApps] = useState<UnityApp[]>([]);
  const [accesses, setAccesses] = useState<AppAccess[]>([]);
  const [usageLogs, setUsageLogs] = useState<AppUsageLog[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState<UnityApp | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"directory" | "activity" | "costs">("directory");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [directory, employeeRows] = await Promise.all([
        api.get<{ apps: UnityApp[]; accesses: AppAccess[]; usageLogs: AppUsageLog[] }>("/organization/unity-apps"),
        api.get<Array<Employee & { status: string }>>("/employees/directory"),
      ]);
      setApps(directory.apps);
      setAccesses(directory.accesses);
      setUsageLogs(directory.usageLogs);
      setEmployees(employeeRows.filter((employee) => employee.status === "active"));
    } catch (error) {
      setApps([]);
      setAccesses([]);
      setUsageLogs([]);
      setEmployees([]);
      toast(appUiText("Could not load Unity apps"), error instanceof Error ? error.message : appUiText("Please try again."), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(apps.map((a) => a.category))).sort()],
    [apps]
  );

  const filteredApps = useMemo(() => {
    return apps.filter((a) => {
      const matchCat = categoryFilter === "All" || a.category === categoryFilter;
      const matchStatus = statusFilter === "all" || a.status === statusFilter;
      const matchSearch =
        !searchTerm ||
        a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (a.description || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchCat && matchStatus && matchSearch;
    });
  }, [apps, categoryFilter, statusFilter, searchTerm]);

  const getAccessCount = useCallback(
    (appId: number) => accesses.filter((a) => a.app_id === appId).length,
    [accesses]
  );

  const getUsageCount = useCallback(
    (appId: number) => usageLogs.filter((l) => l.app_id === appId).length,
    [usageLogs]
  );

  const getTodayMinutes = useCallback(
    (appId: number) => {
      const today = new Date().toDateString();
      return usageLogs
        .filter((l) => l.app_id === appId && new Date(l.logged_at).toDateString() === today)
        .reduce((s, l) => s + (l.duration_minutes || 0), 0);
    },
    [usageLogs]
  );

  const totalMonthlyCost = useMemo(
    () => apps.reduce((s, a) => s + Number(a.monthly_cost || 0), 0),
    [apps]
  );
  const activeApps = useMemo(() => apps.filter((a) => a.status === "active").length, [apps]);
  const totalUsers = useMemo(() => new Set(accesses.map((a) => a.employee_id)).size, [accesses]);
  const todayEvents = useMemo(
    () => usageLogs.filter((l) => new Date(l.logged_at).toDateString() === new Date().toDateString()).length,
    [usageLogs]
  );

  return {
    apps,
    accesses,
    usageLogs,
    employees,
    loading,
    selectedApp,
    setSelectedApp,
    categoryFilter,
    setCategoryFilter,
    statusFilter,
    setStatusFilter,
    searchTerm,
    setSearchTerm,
    activeTab,
    setActiveTab,
    categories,
    filteredApps,
    getAccessCount,
    getUsageCount,
    getTodayMinutes,
    totalMonthlyCost,
    activeApps,
    totalUsers,
    todayEvents,
    loadAll,
  };
}
