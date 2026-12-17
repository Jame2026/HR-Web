import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTools } from "./hooks/useTools";
import { ToolsHeader } from "./components/ToolsHeader";
import { ToolsFilterBar } from "./components/ToolsFilterBar";
import { ToolsCardGridView } from "./components/views/ToolsCardGridView";
import { ToolsTableView } from "./components/views/ToolsTableView";
import { ToolsAccessMatrixView } from "./components/views/ToolsAccessMatrixView";
import { ToolsActivityAuditView } from "./components/views/ToolsActivityAuditView";
import { ToolDetailDrawer } from "./components/drawers/ToolDetailDrawer";
import { GrantAccessModal } from "./components/modals/GrantAccessModal";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";

export default function ToolsPage() {
  const $ui = useAppUiText();
  const {
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    canManage,
    tools,
    assignments,
    usages,
    employees,
    loading,
    tab,
    setTab,
    categoryFilter,
    setCategoryFilter,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    activeTools,
    totalAssignments,
    totalUsages,
    avgUsagePerTool,
    categories,
    departments,
    filteredTools,
    saving,
    selectedTool,
    setSelectedTool,
    assignModalOpen,
    setAssignModalOpen,
    assignTargetTool,
    assignEmployeeIds,
    setAssignEmployeeIds,
    assignSearch,
    setAssignSearch,
    assignDeptFilter,
    setAssignDeptFilter,
    openAssign,
    handleGrantAccess,
    handleRevokeAccess,
    handleToggleStatus,
  } = useTools();

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-[#F8F8F7] p-3 sm:p-4 lg:p-5 font-sans">
        <ToolsHeader
          tab={tab}
          setTab={setTab}
          activeTools={0}
          totalAssignments={0}
          totalUsages={0}
          avgUsagePerTool={0}
        />
        <PartnerBranchPrivacyShield
          moduleName="System Tools & Utilities"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F7] p-3 sm:p-4 lg:p-5 font-sans">
      {/* Top Header & Metrics Summary */}
      <ToolsHeader
        tab={tab}
        setTab={setTab}
        activeTools={activeTools}
        totalAssignments={totalAssignments}
        totalUsages={totalUsages}
        avgUsagePerTool={avgUsagePerTool}
        tools={filteredTools}
        assignments={assignments}
        usages={usages}
      />

      {/* Main Tab Views */}
      {loading ? (
        <div className="mt-5 overflow-hidden rounded-xl border border-border bg-white shadow-sm" role="status" aria-busy="true" aria-label={$ui("Loading tools & permissions catalog...")}>
          <div className="flex items-center justify-between border-b border-border p-4">
            <div className="h-4 w-40 animate-pulse rounded-md bg-slate-200" />
            <div className="h-9 w-28 animate-pulse rounded-md bg-slate-200" />
          </div>
          <div className="space-y-4 p-4">
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div key={row} className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-4 border-b border-border pb-4 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 animate-pulse rounded-lg bg-slate-200" />
                  <div className="h-4 w-32 animate-pulse rounded-md bg-slate-200" />
                </div>
                <div className="h-4 w-20 animate-pulse rounded-md bg-slate-200" />
                <div className="h-4 w-16 animate-pulse rounded-md bg-slate-200" />
                <div className="h-6 w-24 animate-pulse rounded-md bg-slate-200" />
              </div>
            ))}
          </div>
        </div>
      ) : tab === "tools" ? (
        <>
          <ToolsFilterBar
            categories={categories}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            viewMode={viewMode}
            setViewMode={setViewMode}
          />

          {viewMode === "cards" ? (
            <ToolsCardGridView
              tools={filteredTools}
              assignments={assignments}
              usages={usages}
              canManage={canManage}
              onSelect={setSelectedTool}
              onOpenAssign={openAssign}
              onToggleStatus={handleToggleStatus}
            />
          ) : (
            <ToolsTableView
              tools={filteredTools}
              assignments={assignments}
              usages={usages}
              canManage={canManage}
              onSelect={setSelectedTool}
              onOpenAssign={openAssign}
              onToggleStatus={handleToggleStatus}
            />
          )}
        </>
      ) : tab === "access" ? (
        <ToolsAccessMatrixView
          tools={tools}
          employees={employees}
          assignments={assignments}
          departments={departments}
          canManage={canManage}
          onRevokeAccess={handleRevokeAccess}
          onOpenAssign={openAssign}
        />
      ) : (
        <ToolsActivityAuditView
          usages={usages}
          tools={tools}
        />
      )}

      {/* Tool Detail Slide-Over Drawer */}
      <ToolDetailDrawer
        tool={selectedTool}
        assignments={assignments}
        usages={usages}
        canManage={canManage}
        onClose={() => setSelectedTool(null)}
        onOpenAssign={openAssign}
        onToggleStatus={handleToggleStatus}
        onRevokeAccess={handleRevokeAccess}
      />

      {/* Grant Access Modal */}
      <GrantAccessModal
        open={assignModalOpen}
        tool={assignTargetTool}
        employees={employees}
        departments={departments}
        assignEmployeeIds={assignEmployeeIds}
        setAssignEmployeeIds={setAssignEmployeeIds}
        assignSearch={assignSearch}
        setAssignSearch={setAssignSearch}
        assignDeptFilter={assignDeptFilter}
        setAssignDeptFilter={setAssignDeptFilter}
        saving={saving}
        onGrant={handleGrantAccess}
        onClose={() => setAssignModalOpen(false)}
      />
    </div>
  );
}