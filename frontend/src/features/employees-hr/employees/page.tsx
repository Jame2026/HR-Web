import { useTranslation } from "react-i18next";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { EmployeesStatsRow } from "./components/EmployeesStatsRow";
import { useNavigate } from "react-router-dom";
import { EmployeesHeader } from "./components/EmployeesHeader";
import { EmployeesFilterBar } from "./components/EmployeesFilterBar";
import { SelectedActionsBar } from "./components/SelectedActionsBar";
import { EmployeesTableSkeleton, EmployeesTableView } from "./components/EmployeesTableView";
import { EmployeesGridView } from "./components/EmployeesGridView";
import { Pagination } from "./components/Pagination";
import { EmployeesModals } from "./components/EmployeesModals";
import { useAuth } from "@/features/auth";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useEmployees } from "./hooks/useEmployees";
import { useEmployeePermission } from "./hooks/useEmployeePermission";
import { useEmployeesPageState } from "./hooks/useEmployeesPageState";

export default function EmployeesPage() {
  const emp = useEmployees();
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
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

  if (emp.isPartnerBranchBlocked) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
        <EmployeesHeader branchCount={emp.branchCount} canManage={false} onOpenAddModal={() => {}} canManageSettings={canManageEmployeeSettings} onOpenSettings={() => navigate("/employees/settings")} />
        <PartnerBranchPrivacyShield moduleName="Employee Directory" userBranchName={emp.userBranchName} hasNoBranch={!emp.userBranchId} />
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-[1680px] space-y-6 bg-background p-4 font-sans sm:p-6 lg:p-8">
      <EmployeesHeader
        branchCount={emp.branchCount}
        canManage={emp.canManage}
        onOpenAddModal={pageState.handleOpenAddModal}
        onOpenChangeStatus={pageState.handleOpenChangeStatus}
        canManageSettings={canManageEmployeeSettings}
        onOpenSettings={() => navigate("/employees/settings")}
      />

      <EmployeesStatsRow stats={emp.stats} branchCount={emp.branchCount} loading={emp.loading} />

      <section aria-label={t('employees.directory')} className="rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
          <h2 className="text-sm font-semibold text-foreground">{t('employees.directory')}</h2>
          <p aria-live="polite" className="text-xs text-muted-foreground tabular-nums">{emp.loading ? t('employees.loading') : t('employees.results', { count: emp.filtered.length })}</p>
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

      <SelectedActionsBar
        selectedCount={emp.selectedIds.size}
        canManage={emp.canManage}
        onBulkInvite={emp.bulkInvite}
        onBulkDelete={emp.bulkDelete}
        onClearSelection={emp.handleSelectAll}
      />

      <div className="overflow-hidden rounded-b-xl bg-card">
        {emp.loading ? <EmployeesTableSkeleton /> : emp.viewMode === "table" ? (
          <EmployeesTableView
            employees={emp.pagedEmployees}
            rowOffset={Math.max(0, emp.empPageStart - 1)}
            accountStatus={emp.accountStatus}
            biometricDevices={emp.biometricDevices}
            selectedIds={emp.selectedIds}
            selectAll={emp.selectAll}
            visibleColumns={emp.visibleColumns}
            sortField={emp.sortField}
            sortDirection={emp.sortDirection}
            canManage={emp.canManage}
            invitingId={emp.invitingId}
            deletingId={emp.deletingId}
            tableGridStyle={emp.tableGridStyle}
            showSalary={pageState.showSalary}
            onSelectAll={emp.handleSelectAll}
            onSelectOne={emp.handleSelectOne}
            onSort={emp.handleSort}
            onInvite={pageState.handleInviteEmployee}
            onSetUpPhoneAccount={emp.setPhoneAccountEmployee}
            onDelete={emp.deleteEmployee}
            onEdit={emp.handleOpenEditModal}
            onChangeStatus={pageState.handleOpenChangeStatus}
            onDisable={emp.disableEmployee}
            onDeactivate={emp.deactivateEmployee}
          />
        ) : (
          <EmployeesGridView
            employees={emp.pagedEmployees}
            accountStatus={emp.accountStatus}
            biometricDevices={emp.biometricDevices}
            selectedIds={emp.selectedIds}
            visibleColumns={emp.visibleColumns}
            canManage={emp.canManage}
            invitingId={emp.invitingId}
            deletingId={emp.deletingId}
            onSelectOne={emp.handleSelectOne}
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
        submitting={emp.submitting} isSuperAdmin={emp.isSuperAdmin}
        onCloseAddModal={emp.handleCloseModal} onAddEmployee={emp.handleAddEmployee}
        showChangeStatusModal={pageState.showChangeStatusModal}
        changeStatusEmployeeId={pageState.changeStatusEmployeeId}
        onCloseChangeStatus={() => { pageState.setShowChangeStatusModal(false); pageState.setChangeStatusEmployeeId(""); }}
        employees={emp.allEmployees && emp.allEmployees.length > 0 ? emp.allEmployees : emp.filtered}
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
  );
}
