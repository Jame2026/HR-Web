import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { EmployeesHeader } from "./components/EmployeesHeader";
import { EmployeesFilterBar } from "./components/EmployeesFilterBar";
import { EmployeesTableSkeleton, EmployeesTableView } from "./components/EmployeesTableView";
import { EmployeesGridView } from "./components/EmployeesGridView";
import { Pagination } from "./components/Pagination";
import { EmployeesModals } from "./components/EmployeesModals";
import { useAuth } from "@/features/auth";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useEmployees } from "./hooks/useEmployees";
import { useEmployeePermission } from "./hooks/useEmployeePermission";
import { useEmployeesPageState } from "./hooks/useEmployeesPageState";
import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";

/** Opens the edit form for `?action=edit&employee=<id>` and returns to that profile when it closes. */
function useProfileEditLink(emp: ReturnType<typeof useEmployees>) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [opened, setOpened] = useState(false);
  const { canManage, loading, scopedEmployees, showAddModal, handleOpenEditModal } = emp;
  const employeeId = params.get("action") === "edit" ? params.get("employee") : null;
  useEffect(() => {
    if (!employeeId || loading) return;
    if (opened) {
      if (!showAddModal) navigate(`/employees/${encodeURIComponent(employeeId)}`, { replace: true });
      return;
    }
    const target = canManage ? scopedEmployees.find((e) => e.id === employeeId) : undefined;
    if (!target) return;
    setOpened(true);
    handleOpenEditModal(target);
  }, [employeeId, opened, canManage, loading, scopedEmployees, showAddModal, handleOpenEditModal, navigate]);
}

function useDirectoryAction(emp: ReturnType<typeof useEmployees>, pageState: ReturnType<typeof useEmployeesPageState>) {
  const [params, setParams] = useSearchParams();
  const [opened, setOpened] = useState<string | null>(null);
  const { handleOpenAddModal, setShowImportModal, showImportModal } = pageState;
  const { canManage, loading, showAddModal, handleCloseModal } = emp;
  useEffect(() => {
    const action = params.get("action");
    if (opened && opened !== action) {
      if (opened === "add") handleCloseModal();
      else setShowImportModal(false);
      setOpened(null);
    }
    if (!canManage || loading || (action !== "add" && action !== "import")) return;
    if (!opened) {
      setOpened(action);
      if (action === "add") handleOpenAddModal();
      else setShowImportModal(true);
    } else if (!showAddModal && !showImportModal) {
      const next = new URLSearchParams(params);
      next.delete("action");
      setParams(next, { replace: true });
    }
  }, [opened, canManage, loading, handleOpenAddModal, handleCloseModal, showAddModal, showImportModal, params, setParams, setShowImportModal]);
}

export default function EmployeesPage() {
  const emp = useEmployees();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { canManageEmployeeSettings } = useEmployeePermission();

  const pageState = useEmployeesPageState({
    isSuperAdmin: emp.isSuperAdmin,
    userBranchId: emp.userBranchId,
    targetBranch: emp.targetBranch,
    branches: emp.branches,
    setForm: emp.setForm,
    setShowAddModal: emp.setShowAddModal,
    setEditingEmployeeId: emp.setEditingEmployeeId,
    inviteUser: emp.inviteUser,
  });

  useDirectoryAction(emp, pageState);
  useProfileEditLink(emp);

  if (emp.isPartnerBranchBlocked) {
    return (
      <div className="p-3 sm:p-4 lg:p-5 space-y-6">
        <EmployeesHeader branchCount={emp.branchCount} canManage={false} onOpenAddModal={() => {}} canManageSettings={canManageEmployeeSettings} />
        <PartnerBranchPrivacyShield moduleName="Employee Directory" userBranchName={emp.userBranchName} hasNoBranch={!emp.userBranchId} />
      </div>
    );
  }

  return (
    <RequestSettingsProvider module="employees">
    <div className="min-h-screen space-y-6 bg-background font-sans p-3 sm:p-4 lg:p-5">
      <EmployeesHeader
        branchCount={emp.branchCount}
        canManage={emp.canManage}
        onOpenAddModal={pageState.handleOpenAddModal}
        canManageSettings={canManageEmployeeSettings}
      />

      <section aria-label={t('employees.directory')} className="rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
          <h2 className="text-sm font-semibold text-foreground">{t('employees.directory')}</h2>
        </div>
      <EmployeesFilterBar
        search={emp.search} setSearch={emp.setSearch}
        showFilters={emp.showFilters} setShowFilters={emp.setShowFilters}
        showColumnMenu={emp.showColumnMenu} setShowColumnMenu={emp.setShowColumnMenu}
        filterDivision={emp.filterDivision} setFilterDivision={emp.setFilterDivision}
        filterDept={emp.filterDept} setFilterDept={emp.setFilterDept}
        filterStatus={emp.filterStatus} setFilterStatus={emp.setFilterStatus}
        filterJobStatus={emp.filterJobStatus} setFilterJobStatus={emp.setFilterJobStatus}
        filterRole={emp.filterRole} setFilterRole={emp.setFilterRole}
        filterEmployeeType={emp.filterEmployeeType} setFilterEmployeeType={emp.setFilterEmployeeType}
        filterEmployeeLevel={emp.filterEmployeeLevel} setFilterEmployeeLevel={emp.setFilterEmployeeLevel}
        filterBranch={emp.filterBranch} setFilterBranch={emp.setFilterBranch}
        filterWorkLocation={emp.filterWorkLocation} setFilterWorkLocation={emp.setFilterWorkLocation}
        filterAccount={emp.filterAccount} setFilterAccount={emp.setFilterAccount}
        filterDateOption={emp.filterDateOption} setFilterDateOption={emp.setFilterDateOption}
        filterContractType={emp.filterContractType} setFilterContractType={emp.setFilterContractType}
        contractTypes={emp.contractTypes} jobStatuses={emp.jobStatuses}
        divisions={emp.divisions} depts={emp.depts} positions={emp.positions}
        employeeTypes={emp.employeeTypes} employeeLevels={emp.employeeLevels}
        branches={emp.branches} workSites={emp.workSites}
        visibleColumns={emp.visibleColumns} setVisibleColumns={emp.setVisibleColumns}
        viewMode={emp.viewMode} setViewMode={emp.setViewMode}
        employees={emp.filtered} accountStatus={emp.accountStatus}
        onOpenImport={emp.canManage ? () => pageState.setShowImportModal(true) : undefined}
        showSalary={pageState.showSalary} setShowSalary={pageState.handleToggleSalary}
      />

      <div className="overflow-hidden rounded-b-xl bg-card">
        {emp.loading ? <EmployeesTableSkeleton /> : emp.viewMode === "table" ? (
          <EmployeesTableView
            employees={emp.pagedEmployees}
            rowOffset={Math.max(0, emp.empPageStart - 1)}
            accountStatus={emp.accountStatus}
            biometricDevices={emp.biometricDevices}
            visibleColumns={emp.visibleColumns}
            sortField={emp.sortField}
            sortDirection={emp.sortDirection}
            canManage={emp.canManage}
            invitingId={emp.invitingId}
            deletingId={emp.deletingId}
            tableGridStyle={emp.tableGridStyle}
            showSalary={pageState.showSalary}
            onSort={emp.handleSort}
            onInvite={pageState.handleInviteEmployee}
            onSetUpPhoneAccount={emp.setPhoneAccountEmployee}
            onDelete={emp.deleteEmployee}
            onEdit={emp.handleOpenEditModal}
            onActivate={emp.activateEmployee}
          />
        ) : (
          <EmployeesGridView
            employees={emp.pagedEmployees}
            accountStatus={emp.accountStatus}
            biometricDevices={emp.biometricDevices}
            visibleColumns={emp.visibleColumns}
            canManage={emp.canManage}
            invitingId={emp.invitingId}
            deletingId={emp.deletingId}
            onInvite={pageState.handleInviteEmployee}
            onSetUpPhoneAccount={emp.setPhoneAccountEmployee}
            onDelete={emp.deleteEmployee}
          />
        )}

        {!emp.loading && emp.filtered.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
              <AppIcon className="ri-user-search-line size-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">{t("employees.empty")}</p>
            <p className="text-sm text-muted-foreground mt-2">{t("employees.emptyHint")}</p>
          </div>
        )}
      </div>

      <Pagination
        totalCount={emp.filtered.length}
        pageSize={emp.pageSize}
        setPageSize={emp.setPageSize}
        page={emp.page}
        setPage={emp.setPage}
        totalPages={emp.empTotalPages}
        pageStart={emp.empPageStart}
        pageEnd={emp.empPageEnd}
      />

      </section>

      <EmployeesModals
        showAddModal={emp.showAddModal} editingEmployeeId={emp.editingEmployeeId}
        form={emp.form} setForm={emp.setForm}
        branches={emp.branches} managers={emp.managers}
        submitting={emp.submitting} scheduleLoading={emp.scheduleLoading} isSuperAdmin={emp.isSuperAdmin}
        onCloseAddModal={emp.handleCloseModal} onAddEmployee={emp.handleAddEmployee}
        depts={emp.depts} divisions={emp.divisions} positions={emp.positions}
        onLoadEmployees={emp.loadEmployees}
        phoneAccountEmployee={emp.phoneAccountEmployee} roles={emp.roles}
        onClosePhoneAccount={() => emp.setPhoneAccountEmployee(null)}
        onSetUpPhoneUser={emp.setUpPhoneUser}
        showImportModal={pageState.showImportModal} actorName={emp.actorName} roleName={emp.roleName}
        onCloseImport={() => pageState.setShowImportModal(false)}
        showPinModal={pageState.showPinModal} onClosePinModal={() => pageState.setShowPinModal(false)}
        onPinSuccess={() => pageState.setShowSalary(true)} userEmail={user?.email}
      />
    </div>
    </RequestSettingsProvider>
  );
}
