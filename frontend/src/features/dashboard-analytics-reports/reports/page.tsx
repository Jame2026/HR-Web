import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { ReportCatalog } from "./components/ReportCatalog";
import { AttendanceSummaryReport } from "./layout/AttendanceSummaryReport";
import { AttendanceRecordsReport } from "./layout/AttendanceRecordsReport";
import { AttendanceSchedulesReport } from "./layout/AttendanceSchedulesReport";
import { openableReport } from "./reportCatalog";
import { usePermissions } from "@/features/auth";
import { ReportsHeader } from "./components/ReportsHeader";
import { ReportsSidebarFilters } from "./components/filters/ReportsSidebarFilters";
import ReportViewer from "./components/ReportViewer";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useReportsData } from "./hooks/useReportsData";
import { useBranchScope } from "@/context/BranchContext";
import { exportToExcel, exportToPDF } from "./exportUtils";

export default function ReportsPage() {
  // Without a ?module= this user may open, the page is the catalog of reports.
  const { can, loading } = usePermissions();
  const [searchParams] = useSearchParams();
  // The viewer mounts only for an openable report, so a hidden or planned one is never fetched.
  if (loading) return null;
  const report = openableReport(searchParams.get("module"), can);
  if (!report) return <ReportCatalogPage />;
  // Reports move to the shared layout one at a time.
  const Shared = SHARED_REPORTS[report.key];
  return Shared ? <SharedLayoutPage Report={Shared} /> : <ReportViewerPage />;
}

const SHARED_REPORTS: Record<string, () => React.JSX.Element> = {
  attendance: AttendanceRecordsReport,
  "attendance-summary": AttendanceSummaryReport,
  shifts: AttendanceSchedulesReport,
};

function SharedLayoutPage({ Report }: Readonly<{ Report: () => React.JSX.Element }>) {
  const { isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();
  return (
    <div className="min-h-screen bg-[#F8F8F7] p-3 sm:p-4 lg:p-5 font-sans">
      {isPartnerBranchBlocked ? (
        <PartnerBranchPrivacyShield moduleName="Executive Reports & Analytics" userBranchName={userBranchName} hasNoBranch={!userBranchId} />
      ) : <Report />}
    </div>
  );
}

function ReportCatalogPage() {
  const { isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();
  return (
    <div className="min-h-screen bg-[#F8F8F7] p-3 sm:p-4 lg:p-5 font-sans">
      {isPartnerBranchBlocked ? (
        <PartnerBranchPrivacyShield moduleName="Executive Reports & Analytics" userBranchName={userBranchName} hasNoBranch={!userBranchId} />
      ) : <ReportCatalog />}
    </div>
  );
}

function ReportViewerPage() {
  const {
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    activeModule,
    setActiveModule,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    recordStatus,
    setRecordStatus,
    employeeSearch,
    setEmployeeSearch,
    departmentFilter,
    setDepartmentFilter,
    branchFilter,
    setBranchFilter,
    departments,
    branches,
    reportData,
    reportColumns,
    isEmployeeScoped,
    isNameScoped,
    isDateScoped,
    reportConfig,
    handleDataReady,
  } = useReportsData();

  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);
  const $ui = useAppUiText();

  const handleExportExcel = () => {
    setExporting("xlsx");
    exportToExcel(activeModule, reportColumns, reportData);
    setTimeout(() => setExporting(null), 800);
  };

  const handleExportPDF = () => {
    setExporting("pdf");
    exportToPDF(activeModule, reportColumns, reportData, dateFrom, dateTo, isDateScoped);
    setTimeout(() => setExporting(null), 800);
  };

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-[#F8F8F7] p-3 sm:p-4 lg:p-5 font-sans">
        <ReportsHeader
          reportDataLength={0}
          exporting={null}
          onExportPDF={() => {}}

          onExportExcel={() => {}}
        />
        <PartnerBranchPrivacyShield
          moduleName="Executive Reports & Analytics"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F7] p-3 sm:p-4 lg:p-5 font-sans">
      <Link to="/reports" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        <i className="ri-arrow-left-line" aria-hidden="true" />{$ui("All reports")}
      </Link>
      {/* Top Header with Export Action Menu */}
      <ReportsHeader
        reportDataLength={reportData.length}
        exporting={exporting}
        onExportPDF={handleExportPDF}

        onExportExcel={handleExportExcel}
      />

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left panel — Module Selector + Filters */}
        <ReportsSidebarFilters
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          recordStatus={recordStatus}
          setRecordStatus={setRecordStatus}
          isEmployeeScoped={isEmployeeScoped}
          isNameScoped={isNameScoped}
          employeeSearch={employeeSearch}
          setEmployeeSearch={setEmployeeSearch}
          departmentFilter={departmentFilter}
          setDepartmentFilter={setDepartmentFilter}
          branchFilter={branchFilter}
          setBranchFilter={setBranchFilter}
          departments={departments}
          branches={branches}
          isDateScoped={isDateScoped}
          dateFrom={dateFrom}
          setDateFrom={setDateFrom}
          dateTo={dateTo}
          setDateTo={setDateTo}
        />

        {/* Right panel — Live Database Report Table View */}
        <ReportViewer
          config={reportConfig}
          onDataReady={handleDataReady}
        />
      </div>
    </div>
  );
}
