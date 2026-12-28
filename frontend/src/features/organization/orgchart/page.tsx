import { useCallback, useState } from "react";
import { OrgChartHeader } from "./components/OrgChartHeader";
import { OrgChartFilterBar } from "./components/OrgChartFilterBar";
import { OrgChartView } from "./components/tree/OrgChartView";
import { OrgChartDepartmentsView } from "./components/departments/OrgChartDepartmentsView";
import { OrgChartListView } from "./components/list/OrgChartListView";
import { EmployeeQuickDrawer } from "./components/modals/EmployeeQuickDrawer";
import { EditManagerModal } from "./components/modals/EditManagerModal";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useOrgChart } from "./hooks/useOrgChart";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";

export default function OrgChart() {
  const {
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    canEditManager,
    employees,
    branches,
    loading,
    tree,
    depth,
    setDepth,
    loadEmployees,
    toggleNode,
    expandAll,
    collapseAll,
    searchTerm,
    setSearchTerm,
    deptFilter,
    setDeptFilter,
    viewMode,
    setViewMode,
    departments,
    filteredList,
    selectedEmployee,
    setSelectedEmployee,
    editManagerModal,
    setEditManagerModal,
    newManagerId,
    setNewManagerId,
    saving,
    handleUpdateManager,
    openEditManager,
  } = useOrgChart();

  const [zoom, setZoom] = useState(100);

  const getDirectReports = useCallback(
    (id: string) => employees.filter((e) => e.reports_to === id),
    [employees]
  );

  const getManager = useCallback(
    (managerId: string | null) => employees.find((e) => e.id === managerId),
    [employees]
  );

  const activeBranchName = branches.length === 1 ? branches[0]?.name : (employees[0]?.branches?.name || undefined);

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (isPartnerBranchBlocked) {
    return (
      <div className="p-3 sm:p-4 lg:p-5 min-h-screen bg-[#F8F9FB] dark:bg-slate-950 font-sans transition-colors">
        <OrgChartHeader
          viewMode={viewMode}
          setViewMode={setViewMode}
          onExpandAll={() => {}}
          onCollapseAll={() => {}}
        />
        <PartnerBranchPrivacyShield
          moduleName="Organization Chart"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 min-h-screen bg-[#F8F9FB] dark:bg-slate-950 font-sans transition-colors">
      {/* Header */}
      <OrgChartHeader
        branchName={activeBranchName}
        onRefresh={() => { void loadEmployees(); }}
        viewMode={viewMode}
        setViewMode={setViewMode}
        onExpandAll={expandAll}
        onCollapseAll={collapseAll}
        employees={employees}
      />

      {/* Search, filter, depth and zoom */}
      <OrgChartFilterBar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        deptFilter={deptFilter}
        setDeptFilter={setDeptFilter}
        departments={departments}
        tree={viewMode === "tree" ? { depth, onDepthChange: setDepth, zoom, onZoomChange: setZoom } : undefined}
      />

      {/* View 1: Tree View */}
      {viewMode === "tree" && (
        <div className="rounded-lg border border-border bg-card p-6 sm:p-8">
          <div style={{ zoom: zoom / 100 }}>
            <OrgChartView
              tree={tree}
              searchTerm={searchTerm}
              deptFilter={deptFilter}
              onToggleNode={toggleNode}
              onSelectEmployee={setSelectedEmployee}
            />
          </div>
        </div>
      )}

      {/* View 2: Departments / Teams Grid View */}
      {viewMode === "departments" && (
        <OrgChartDepartmentsView
          employees={filteredList}
          searchTerm={searchTerm}
          onSelectEmployee={setSelectedEmployee}
        />
      )}

      {/* View 3: Table List View */}
      {viewMode === "list" && (
        <OrgChartListView
          employees={filteredList}
          canEditManager={canEditManager}
          onOpenEditManager={openEditManager}
          getManager={getManager}
          getDirectReports={getDirectReports}
        />
      )}

      {/* Modals & Quick Drawers */}
      <EmployeeQuickDrawer
        selectedEmployee={selectedEmployee}
        canEditManager={canEditManager}
        onClose={() => setSelectedEmployee(null)}
        onOpenEditManager={openEditManager}
        getManager={getManager}
        getDirectReports={getDirectReports}
      />

      <EditManagerModal
        isOpen={editManagerModal}
        onClose={() => setEditManagerModal(false)}
        selectedEmployee={selectedEmployee}
        employees={employees}
        newManagerId={newManagerId}
        setNewManagerId={setNewManagerId}
        saving={saving}
        onSave={handleUpdateManager}
      />
    </div>
  );
}
