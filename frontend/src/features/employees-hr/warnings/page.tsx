import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePermissions } from "@/features/auth";
import { useDisciplinary } from "./hooks/useDisciplinary";
import { useWarningPermission } from "./hooks/useWarningPermission";
import { DisciplinaryHeader } from "./components/DisciplinaryHeader";
import { WarningFilterBar } from "./components/WarningFilterBar";
import { DisciplinaryTableView } from "./components/DisciplinaryTableView";
import { WarningDetailModal } from "./components/WarningDetailModal";
import { CreateEmployeeWarningForm } from "./components/CreateEmployeeWarningForm";
import { Pagination } from "@/features/attendance-scheduling/attendance-logs/components/Pagination";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import { exportDisciplinaryPDF, exportDisciplinaryXLSX } from "./exports";

export default function DisciplinaryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const { canManageWarningSettings } = useWarningPermission();

  const canViewEmployees = can("employees");
  const canViewChangeStatus = can("change-statuses") || can("movements") || can("employees");
  const canViewExits = can("exit") || can("employees");
  const canViewWarnings = can("warnings") || can("disciplinary") || can("employees");
  const canViewComplaints = can("complaints") || can("feedback") || can("employees");

  const {
    canManage,
    isSuperAdmin,
    userBranchName,
    activeBranchId,
    isPartnerBranchBlocked,
    employees,
    branches,
    workLocations,
    departments,
    divisions,
    positions,
    employeeTypes,
    employeeLevels,
    loading,
    selectedRecord,
    setSelectedRecord,
    showModal,
    setShowModal,
    saving,
    newRecord,
    setNewRecord,
    filterType,
    setFilterType,
    filterStatus,
    setFilterStatus,
    filterBranch,
    setFilterBranch,
    filterWorkLocation,
    setFilterWorkLocation,
    filterDivision,
    setFilterDivision,
    filterDept,
    setFilterDept,
    filterRole,
    setFilterRole,
    filterEmployeeType,
    setFilterEmployeeType,
    filterEmployeeLevel,
    setFilterEmployeeLevel,
    searchQuery,
    setSearchQuery,
    filterDateOption,
    setFilterDateOption,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    pageSize,
    setPageSize,
    page,
    setPage,
    filteredRecords,
    totalPages,
    pagedRecords,
    handleCreateRecord,
    handleEditRecord,
    handleVoidRecord,
    handleDeleteRecord,
    openCreateModal,
  } = useDisciplinary();

  useEffect(() => {
    if (location.pathname.endsWith("/create") && !showModal) {
      openCreateModal();
    }
  }, [location.pathname, showModal, openCreateModal]);

  const handleCloseCreate = useCallback(() => {
    setShowModal(false);
    if (location.pathname.endsWith("/create")) {
      navigate("/disciplinary");
    }
  }, [location.pathname, navigate, setShowModal]);

  if (loading && filteredRecords.length === 0) {
    return (
      <div className="min-h-screen bg-white dark:bg-background">
        <PageLoadingSkeleton />
      </div>
    );
  }

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-sans">
        <DisciplinaryHeader
          canManage={false}
          canManageSettings={canManageWarningSettings}
          onOpenCreateModal={() => {}}
          canViewEmployees={canViewEmployees}
          canViewChangeStatus={canViewChangeStatus}
          canViewExits={canViewExits}
          canViewWarnings={canViewWarnings}
          canViewComplaints={canViewComplaints}
        />
        <PartnerBranchPrivacyShield
          moduleName="Employee Warnings"
          userBranchName={userBranchName}
          hasNoBranch={false}
        />
      </div>
    );
  }

  if (selectedRecord) {
    return (
      <WarningDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onDelete={canManage ? handleDeleteRecord : undefined}
      />
    );
  }

  if (showModal) {
    return (
      <CreateEmployeeWarningForm
        onBack={handleCloseCreate}
        employees={employees}
        branches={branches}
        newRecord={newRecord}
        setNewRecord={setNewRecord}
        saving={saving}
        isSuperAdmin={isSuperAdmin}
        activeBranchId={activeBranchId}
        onSubmit={async (e) => {
          if (e && typeof e.preventDefault === "function") {
            e.preventDefault();
          }
          const ok = await handleCreateRecord(newRecord);
          if (ok) handleCloseCreate();
        }}
      />
    );
  }

  return (
    <RequestSettingsProvider module="warnings">
    <div className="min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-sans">
      <DisciplinaryHeader
        canManage={canManage}
        canManageSettings={canManageWarningSettings}
        onOpenCreateModal={openCreateModal}
        canViewEmployees={canViewEmployees}
        canViewChangeStatus={canViewChangeStatus}
        canViewExits={canViewExits}
        canViewWarnings={canViewWarnings}
        canViewComplaints={canViewComplaints}
      />

      <section aria-label="Warning records" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {/* Warning Filter Bar with Date Filters (Presets + Custom) */}
        <WarningFilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          filterType={filterType}
          setFilterType={setFilterType}
          filterStatus={filterStatus}
          setFilterStatus={setFilterStatus}
          filterDateOption={filterDateOption}
          setFilterDateOption={setFilterDateOption}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
          filterBranch={filterBranch}
          setFilterBranch={setFilterBranch}
          filterWorkLocation={filterWorkLocation}
          setFilterWorkLocation={setFilterWorkLocation}
          filterDivision={filterDivision}
          setFilterDivision={setFilterDivision}
          filterDept={filterDept}
          setFilterDept={setFilterDept}
          filterRole={filterRole}
          setFilterRole={setFilterRole}
          filterEmployeeType={filterEmployeeType}
          setFilterEmployeeType={setFilterEmployeeType}
          filterEmployeeLevel={filterEmployeeLevel}
          setFilterEmployeeLevel={setFilterEmployeeLevel}
          branches={branches}
          workSites={workLocations}
          divisions={divisions}
          depts={departments}
          positions={positions}
          employeeTypes={employeeTypes}
          employeeLevels={employeeLevels}
          onExportPDF={() => exportDisciplinaryPDF(filteredRecords)}
          onExportXLSX={() => void exportDisciplinaryXLSX(filteredRecords)}
        />

        {/* Warning Records Table */}
        <DisciplinaryTableView
          records={pagedRecords}
          onSelectRecord={setSelectedRecord}
          onEditRecord={canManage ? handleEditRecord : undefined}
          onVoidRecord={canManage ? handleVoidRecord : undefined}
          onDeleteRecord={canManage ? handleDeleteRecord : undefined}
        />

        {filteredRecords.length > 0 && (
          <Pagination
            totalCount={filteredRecords.length}
            pageSize={pageSize}
            setPageSize={setPageSize}
            page={page}
            setPage={setPage}
            totalPages={totalPages}
            recordLabel="cases"
            embedded
          />
        )}
      </section>
    </div>
    </RequestSettingsProvider>
  );
}
