import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo } from "react";
import { useNssf } from "../hooks/useNssf";
import { NssfImportModal } from "../components/NssfImportModal";
import { NssfTableRow } from "../components/NssfTableRow";
import { NssfToolbar } from "../components/NssfToolbar";
import { NssfMetricCards } from "../components/NssfMetricCards";
import { exportNssfXLSX } from "../exports/exportNssfXLSX";
import { exportNssfPDF } from "../exports/exportNssfPDF";

export const NssfTab = memo(function NssfTab() {
  const $ui = useAppUiText();
  const {
    filtered,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    importModal,
    setImportModal,
    saveEmployee,
    bulkImport,
    registeredCount,
    unregisteredCount,
    employees,
    migrationNeeded,
  } = useNssf();

  const [exportLoading, setExportLoading] = useState<"xlsx" | "pdf" | null>(null);

  const handleExportXLSX = async () => {
    setExportLoading("xlsx");
    await exportNssfXLSX(filtered);
    setExportLoading(null);
  };

  const handleExportPDF = () => {
    setExportLoading("pdf");
    exportNssfPDF(filtered);
    setExportLoading(null);
  };

  return (
    <div className="space-y-5">
      {/* Migration required banner */}
      {migrationNeeded && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
            <i className="ri-database-2-line text-amber-600" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-amber-900">{$ui("Database Migration Required")}</p>
            <p className="text-xs text-amber-700 mt-0.5">{$ui("The NSSF fields (nssf_number, gender, date_of_birth, etc.) are not yet in your database. Run the migration file against the application PostgreSQL database:")}<code className="ml-1 bg-amber-100 px-1 rounded text-amber-800">{$ui("20260915120000_nssf_management_enhancements.sql")}</code>
            </p>
          </div>
        </div>
      )}

      {/* Metric Cards */}
      <NssfMetricCards
        totalCount={employees.length}
        registeredCount={registeredCount}
        unregisteredCount={unregisteredCount}
      />

      {/* Toolbar */}
      <NssfToolbar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onOpenImport={() => setImportModal(true)}
        onExportXLSX={handleExportXLSX}
        onExportPDF={handleExportPDF}
        exportLoading={exportLoading}
      />

      {/* Table */}
      <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-muted-foreground">{$ui("Loading NSSF data…")}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
              <i className="ri-shield-user-line text-2xl text-gray-300" />
            </div>
            <p className="text-sm font-semibold text-muted-foreground">{$ui("No employees found")}</p>
            <p className="text-xs text-muted-foreground">{$ui("Try adjusting your search or filter")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted">
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("Employee")}</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("NSSF No.")}</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("Name (KH)")}</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("Gender")}</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("Date of Birth")}</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("Join Date")}</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("Salary (USD)")}</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-muted-foreground uppercase tracking-wide">{$ui("Status")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((emp) => (
                  <NssfTableRow key={emp.id} emp={emp} onSave={saveEmployee} saving={saving} />
                ))}
              </tbody>
            </table>
            <div className="px-4 py-2.5 border-t border-border text-[11px] text-muted-foreground">{$ui("Showing")}{filtered.length}{" "}{$ui("of")}{" "}{employees.length}{$ui("employees")}</div>
          </div>
        )}
      </div>

      <NssfImportModal
        isOpen={importModal}
        onClose={() => setImportModal(false)}
        onImport={bulkImport}
        saving={saving}
      />
    </div>
  );
});
