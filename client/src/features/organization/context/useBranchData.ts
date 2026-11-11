import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { BranchInfo } from "./branchTypes";
import { applyUserEmployeeFilter, isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { getCurrentUserEmployee } from "@/services/currentUserEmployee";

let branchesCache: { data: BranchInfo[]; timestamp: number } | null = null;
let inflightBranches: Promise<BranchInfo[]> | null = null;

async function loadBranchesFromDb(): Promise<BranchInfo[]> {
  const [branchesData, locationsData, settingsData] = await Promise.all([
    api.get<any[]>("/reference/branches"),
    api.get<any[]>("/reference/work-locations"),
    api.get<{ key: string; value: string }[]>("/reference/work-schedule-settings"),
  ]);
  const buMap = new Map(settingsData.map((s) => [s.key, s.value === "true"]));

  const sitesList: BranchInfo[] = locationsData.map((loc) => ({
    id: `site:${loc.id}`, name: loc.name, location: loc.description, status: "active", branch_id: loc.branch_id, is_site: true as const,
    work_start_time: loc.work_start_time, work_end_time: loc.work_end_time, break_start_time: loc.break_start_time, break_end_time: loc.break_end_time,
    late_grace_minutes: loc.late_grace_minutes ?? 15, early_leave_grace_minutes: loc.early_leave_grace_minutes ?? 15,
    morning_check_in_start: loc.morning_check_in_start, morning_check_in_end: loc.morning_check_in_end,
    morning_check_out_start: loc.morning_check_out_start, morning_check_out_end: loc.morning_check_out_end,
    afternoon_check_in_start: loc.afternoon_check_in_start, afternoon_check_in_end: loc.afternoon_check_in_end,
    afternoon_check_out_start: loc.afternoon_check_out_start, afternoon_check_out_end: loc.afternoon_check_out_end,
    is_four_punch_enabled: loc.is_four_punch_enabled ?? false,
  }));

  const sortedBranches: BranchInfo[] = [...branchesData]
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
    .map((b) => {
      const settingVal = buMap.get(`bu_four_punch_${b.id}`);
      const has4PunchLoc = locationsData.some((loc) => loc.branch_id === b.id && Boolean(loc.is_four_punch_enabled));
      return {
        id: b.id, name: b.name, location: b.location, status: b.status, is_site: false as const,
        work_start_time: b.work_start_time || null, work_end_time: b.work_end_time || null, break_start_time: null, break_end_time: null,
        late_grace_minutes: b.late_grace_minutes ?? 15, early_leave_grace_minutes: b.early_leave_grace_minutes ?? 15,
        morning_check_in_start: b.morning_check_in_start, morning_check_in_end: b.morning_check_in_end,
        morning_check_out_start: b.morning_check_out_start, morning_check_out_end: b.morning_check_out_end,
        afternoon_check_in_start: b.afternoon_check_in_start, afternoon_check_in_end: b.afternoon_check_in_end,
        afternoon_check_out_start: b.afternoon_check_out_start, afternoon_check_out_end: b.afternoon_check_out_end,
        is_four_punch_enabled: settingVal !== undefined ? settingVal : has4PunchLoc,
      };
    });

  return [...sortedBranches, ...sitesList];
}

export function useBranchData(userEmail?: string | null) {
  const [branches, setBranches] = useState<BranchInfo[]>(() => branchesCache?.data || []);
  const [loading, setLoading] = useState(!branchesCache);
  const [userBranchId, setUserBranchId] = useState<string | null>(null);
  const [userBranchName, setUserBranchName] = useState<string | null>(null);
  const [userSiteId, setUserSiteId] = useState<string | null>(null);
  const [userSiteName, setUserSiteName] = useState<string | null>(null);

  const fetchBranches = useCallback(async (force = false) => {
    if (!force && branchesCache && Date.now() - branchesCache.timestamp < 60000) {
      setBranches(branchesCache.data);
      setLoading(false);
      return branchesCache.data;
    }
    if (inflightBranches) {
      const data = await inflightBranches;
      setBranches(data);
      setLoading(false);
      return data;
    }

    inflightBranches = loadBranchesFromDb().finally(() => { inflightBranches = null; });
    try {
      const data = await inflightBranches;
      branchesCache = { data, timestamp: Date.now() };
      setBranches(data);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUserBranch = useCallback(async () => {
    if (!userEmail) {
      setUserBranchId(null); setUserBranchName(null); setUserSiteId(null); setUserSiteName(null);
      setLoading(false);
      return;
    }
    const data = await getCurrentUserEmployee(userEmail);

    if (data?.branch_id) {
      setUserBranchId(data.branch_id);
      setUserBranchName((data.branches as any)?.name || null);
      setUserSiteName((data.work_locations as any)?.name || null);
      setUserSiteId(data.default_work_location_id || null);
    } else {
      const roleBranch = await api.get<{ id: string; name: string } | null>("/reference/my-role-branch");
      setUserBranchId(roleBranch?.id || null);
      setUserBranchName(roleBranch?.name || null);
      setUserSiteId(null); setUserSiteName(null);
    }
    setLoading(false);
  }, [userEmail]);

  useEffect(() => {
    if (!userEmail) {
      setUserBranchId(null); setUserBranchName(null); setUserSiteId(null); setUserSiteName(null);
      setLoading(false);
      return;
    }
    fetchBranches().catch((error) => console.error("Failed to load branches:", error));
    fetchUserBranch().catch((error) => {
      console.error("Failed to load the user's branch:", error);
      setUserBranchId(null); setUserBranchName(null); setUserSiteId(null); setUserSiteName(null);
      setLoading(false);
    });
  }, [fetchBranches, fetchUserBranch, userEmail]);

  return { branches, loading, userBranchId, userBranchName, userSiteId, userSiteName, fetchBranches };
}
