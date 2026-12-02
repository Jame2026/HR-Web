import { useEffect, useMemo, useState } from "react";

const ATTENDANCE_FILTERS_STORAGE_KEY = "hrm_attendance_filters_v3";

export interface SavedAttendanceFilters {
  filterBranch?: string;
  filterWorkLocation?: string;
  filterDivision?: string;
  filterDepartment?: string;
  filterRole?: string;
  filterEmploymentType?: string;
  filterEmployeeLevel?: string;
  filterStatus?: string;
  pageSize?: number;
}

export const getSavedAttendanceFilters = (): SavedAttendanceFilters | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ATTENDANCE_FILTERS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      filterBranch: typeof parsed.filterBranch === "string" ? parsed.filterBranch : "",
      filterWorkLocation: typeof parsed.filterWorkLocation === "string" ? parsed.filterWorkLocation : "all",
      filterDivision: typeof parsed.filterDivision === "string" ? parsed.filterDivision : "all",
      filterDepartment: typeof parsed.filterDepartment === "string" ? parsed.filterDepartment : "all",
      filterRole: typeof parsed.filterRole === "string" ? parsed.filterRole : "all",
      filterEmploymentType: typeof parsed.filterEmploymentType === "string" ? parsed.filterEmploymentType : "all",
      filterEmployeeLevel: typeof parsed.filterEmployeeLevel === "string" ? parsed.filterEmployeeLevel : "",
      filterStatus: typeof parsed.filterStatus === "string" ? parsed.filterStatus : "all",
      pageSize: typeof parsed.pageSize === "number" && parsed.pageSize > 0 ? parsed.pageSize : 10,
    };
  } catch {
    return null;
  }
};

export function getInitialAttendancePageSize(savedFilters: SavedAttendanceFilters | null): number {
  if (savedFilters?.pageSize && [10, 20, 50, 100, 500, 999999].includes(savedFilters.pageSize)) {
    return savedFilters.pageSize;
  }
  if (typeof window !== "undefined") {
    const savedPageSize = localStorage.getItem("hrm_attendance_page_size");
    if (savedPageSize) {
      const parsed = Number(savedPageSize);
      if ([10, 20, 50, 100, 500, 999999].includes(parsed)) return parsed;
    }
  }
  return 10;
}

function resetFilterStorage() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(ATTENDANCE_FILTERS_STORAGE_KEY);
  }
}

export function useAttendanceFilterPersistence() {
  const savedFilters = useMemo(() => getSavedAttendanceFilters(), []);
  const [filterBranch, setFilterBranch] = useState<string>(() => savedFilters?.filterBranch ?? "");
  const [filterDivision, setFilterDivision] = useState<string>(() => savedFilters?.filterDivision ?? "all");
  const [filterDepartment, setFilterDepartment] = useState<string>(() => savedFilters?.filterDepartment ?? "all");
  const [filterRole, setFilterRole] = useState<string>(() => savedFilters?.filterRole ?? "all");
  const [filterEmploymentType, setFilterEmploymentType] = useState<string>(() => savedFilters?.filterEmploymentType ?? "all");
  const [filterEmployeeLevel, setFilterEmployeeLevel] = useState<string>(() => savedFilters?.filterEmployeeLevel ?? "");
  const [filterStatus, setFilterStatus] = useState<string>(() => savedFilters?.filterStatus ?? "all");
  const [filterWorkLocation, setFilterWorkLocation] = useState<string>(() => savedFilters?.filterWorkLocation ?? "all");
  const [pageSize, setPageSize] = useState<number>(() => getInitialAttendancePageSize(savedFilters));

  // Persist selections until explicitly updated or reset, including the legacy page-size key.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const payload: SavedAttendanceFilters = {
        filterBranch,
        filterWorkLocation,
        filterDivision,
        filterDepartment,
        filterRole,
        filterEmploymentType,
        filterEmployeeLevel,
        filterStatus,
        pageSize,
      };
      localStorage.setItem(ATTENDANCE_FILTERS_STORAGE_KEY, JSON.stringify(payload));
      localStorage.setItem("hrm_attendance_page_size", String(pageSize));
    } catch {
      // ignore
    }
  }, [
    filterBranch,
    filterWorkLocation,
    filterDivision,
    filterDepartment,
    filterRole,
    filterEmploymentType,
    filterEmployeeLevel,
    filterStatus,
    pageSize,
  ]);

  return {
    filterBranch,
    setFilterBranch,
    filterDivision,
    setFilterDivision,
    filterDepartment,
    setFilterDepartment,
    filterRole,
    setFilterRole,
    filterEmploymentType,
    setFilterEmploymentType,
    filterEmployeeLevel,
    setFilterEmployeeLevel,
    filterStatus,
    setFilterStatus,
    filterWorkLocation,
    setFilterWorkLocation,
    pageSize,
    setPageSize,
    resetFilterStorage,
  };
}
