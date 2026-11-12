import type { MissionRecord } from "../types";
import type { MissionDateRange } from "@/features/missions";

export function filterOutsideRecords(scopedRecords: MissionRecord[], selectedType: string, selectedFilter: string, selectedStatus: string, dateRange: MissionDateRange, searchQuery: string) {
    return scopedRecords.filter((m) => {
      // 1. Work type filter
      if (selectedType) {
        const t = (m.work_type || m.mission_type || "Outside Work").trim();
        if (t !== selectedType) return false;
      }

      // 2. Filter scope (daily / hourly / half_day)
      if (selectedFilter !== "all") {
        if (selectedFilter === "daily" && m.mission_for && m.mission_for !== "daily") return false;
        if (selectedFilter === "hourly" && m.mission_for !== "hourly") return false;
        if (selectedFilter === "half_day" && m.mission_for !== "half_day") return false;
      }

      // 3. Status filter
      if (selectedStatus !== "all") {
        const status = (m.status || "").toLowerCase();
        const workStatus = (m.work_status || "").toLowerCase();

        if (selectedStatus === "approved") {
          const isApproved =
            status === "in_progress" ||
            status === "approved" ||
            status === "completed" ||
            status === "done" ||
            workStatus === "checked_in" ||
            workStatus === "checked_out";
          if (!isApproved) return false;
        } else if (selectedStatus === "pending") {
          const isPending = status === "blocked" || status === "pending";
          if (!isPending) return false;
        } else if (selectedStatus === "rejected") {
          const isRejected = status === "rejected" || status === "cancelled";
          if (!isRejected) return false;
        } else if (selectedStatus === "voided") {
          const isVoided = status === "voided" || status === "cancelled";
          if (!isVoided) return false;
        }
      }

      // 4. Date range filter with custom range support
      if (dateRange.start || dateRange.end) {
        const checkInDate = m.work_date || m.work_checked_in_at || m.from_date || m.created_at;
        if (!checkInDate) return false;
        const d = checkInDate.includes("T") ? checkInDate.split("T")[0] : checkInDate;
        if (dateRange.start && d < dateRange.start) return false;
        if (dateRange.end && d > dateRange.end) return false;
      }

      // 5. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const empName = `${m.employees?.first_name || ""} ${m.employees?.last_name || ""} ${m.employees?.display_name || ""}`.toLowerCase();
        const empCode = (m.employees?.employee_code || "").toLowerCase();
        const pos = (m.employees?.position || m.employees?.role || "").toLowerCase();
        const div = (m.employees?.division || "").toLowerCase();
        const dept = (m.employees?.department || "").toLowerCase();
        const title = (m.title || "").toLowerCase();
        const address = (m.work_address || m.work_check_out_address || "").toLowerCase();
        if (
          !empName.includes(q) &&
          !empCode.includes(q) &&
          !pos.includes(q) &&
          !div.includes(q) &&
          !dept.includes(q) &&
          !title.includes(q) &&
          !address.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
}
