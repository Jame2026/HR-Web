import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useMemo, useState } from "react";
import { useBranchScope } from "@/context/BranchContext";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useAttendanceAnalytics } from "./useAttendanceAnalytics";
import { AnalyticsFiltersBar } from "./components/AnalyticsFiltersBar";
import { KpiSummary } from "./components/KpiSummary";
import {
  AttendanceTrendCard,
  MonthlyComparisonCard,
} from "./components/AttendanceTrendCard";
import {
  DepartmentComparisonCard,
  DistributionCard,
} from "./components/DistributionCards";
import { AttendanceExceptionsCard } from "./components/AttendanceExceptionsCard";
import { RecentAttendanceTable } from "./components/RecentAttendanceTable";
import { exportAnalyticsExcel, exportAnalyticsPDF } from "./analyticsExport";
import { kpiDayLabel } from "./deriveAnalytics";
import { getUiLocale } from "@/i18n/locale";

export default function Analytics() {
  const $ui = useAppUiText();
  const locale = getUiLocale("en-US");
  const { isPartnerBranchBlocked, userBranchName, userBranchId, isBranchScoped, targetBranch } =
    useBranchScope();

  const {
    filters,
    payload,
    loading,
    divisionOptions,
    departmentOptions,
    deviceOptions,
    setRange,
    setDivision,
    setDepartment,
    setDevice,
    setSearch,
  } = useAttendanceAnalytics({ branchId: isBranchScoped ? null : targetBranch });

  const [exporting, setExporting] = useState(false);

  // Local calendar day, not UTC: the counts are read from the newest recorded
  // day, which is "Today" only when the viewer's date matches it.
  const today = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  const latestRecordedDate = payload.trend.length
    ? payload.trend[payload.trend.length - 1].date
    : "";

  const latestDateLabel = latestRecordedDate
    ? $ui(kpiDayLabel(latestRecordedDate, today, locale))
    : $ui("Latest recorded day");

  const caption = useMemo(() => {
    const division = filters.division || $ui("All Divisions");
    const department = filters.department || $ui("All Departments");
    const device = filters.device || $ui("All Devices");
    return `${filters.dateFrom} → ${filters.dateTo} · ${division} · ${department} · ${device}`;
  }, [filters, $ui]);

  const runExport = (kind: "excel" | "pdf") => {
    setExporting(true);
    try {
      if (kind === "excel") exportAnalyticsExcel(payload, caption);
      else exportAnalyticsPDF(payload, caption);
    } finally {
      setExporting(false);
    }
  };

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen p-3 sm:p-4 lg:p-5">
        <PartnerBranchPrivacyShield
          moduleName="Analytics Dashboard"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-5">
      <PageHeader
        title={$ui("Attendance Analytics")}
        subtitle={$ui(
          "Track attendance, punctuality and departmental trends across the selected period.",
        )}
      />

      <AnalyticsFiltersBar
        dateFrom={filters.dateFrom}
        dateTo={filters.dateTo}
        division={filters.division ?? ""}
        department={filters.department}
        device={filters.device ?? ""}
        search={filters.search ?? ""}
        divisions={divisionOptions}
        departments={departmentOptions}
        devices={deviceOptions}
        onRangeChange={setRange}
        onDivisionChange={setDivision}
        onDepartmentChange={setDepartment}
        onDeviceChange={setDevice}
        onSearchChange={setSearch}
        onExportExcel={() => runExport("excel")}
        onExportPDF={() => runExport("pdf")}
        exporting={exporting || payload.records.length === 0}
      />

      {payload.failed && !loading && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive"
        >
          <i aria-hidden="true" className="ri-error-warning-line mt-0.5 size-4 shrink-0" />
          <p>{$ui("Could not load attendance analytics. Check your connection and try again.")}</p>
        </div>
      )}

      <KpiSummary kpis={payload.kpis} latestDateLabel={latestDateLabel} />

      {/* Main analytics: trend takes two thirds, month-over-month the rest. */}
      <div className={`grid grid-cols-1 gap-4 xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
        <div className="xl:col-span-2">
          <AttendanceTrendCard
            trend={payload.trend}
            overallRate={payload.overallRate}
            recordsInRange={payload.records.length}
          />
        </div>
        <MonthlyComparisonCard monthly={payload.monthly} />
      </div>

      {/* Secondary analytics: distribution, department comparison, exceptions. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <DistributionCard distribution={payload.distribution} total={payload.records.length} />
        <DepartmentComparisonCard departments={payload.departments} />
        <div className="lg:col-span-2 xl:col-span-1">
          <AttendanceExceptionsCard exceptions={payload.exceptions} />
        </div>
      </div>

      <RecentAttendanceTable records={payload.records} />
    </div>
  );
}
