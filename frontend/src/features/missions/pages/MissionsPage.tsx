import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import { useMemo, useState } from "react";
import { groupMissions } from "../utils/missionGroups";
import { useNavigate } from "react-router-dom";
import { usePermissions } from "@/features/auth";
import { useMissionsData } from "../hooks/useMissionsData";
import { canManageMissionSettings } from "../utils/missionSettingsAccess";
import { MissionsHeader } from "../components/MissionsHeader";
import { MissionsFilterBar } from "../components/MissionsFilterBar";
import { MissionsTableView } from "../components/MissionsTableView";
import { MissionDetailModal } from "../components/MissionDetailModal";
import { MissionModal } from "../components/MissionModal";
import { RecordsTableSkeleton } from "../components/RecordsTableSkeleton";
import { MissionsPagination } from "../components/table/MissionsPagination";

export default function MissionsPage() {
  const navigate = useNavigate();
  const { role, isEmployee, isSuperAdmin, loading: permissionsLoading } = usePermissions();
  const showCreateForEmployee = !permissionsLoading && (isSuperAdmin || (role !== null && !isEmployee));

  const {
    loading,
    search,
    setSearch,
    selectedType,
    setSelectedType,
    selectedStatus,
    setSelectedStatus,
    employeeFilters,
    setEmployeeFilters,
    dateRange,
    missionTypes,
    scopedMissions,
    filteredMissions,
    showCreateModal,
    setShowCreateModal,
    createMode,
    selectedMission,
    setSelectedMission,
    loadData,
    handleDateRangePreset,
    handleMissionDecision,
    handleExportExcel,
    handleExportPDF,
  } = useMissionsData();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  // A search can match a teammate alone. Resolve the main employee before filtering.
  const missionGroups = useMemo(() => groupMissions(scopedMissions), [scopedMissions]);
  const groups = useMemo(() => {
    const matches = new Set(filteredMissions);
    return missionGroups.flatMap(group => {
      const members = group.members.filter(member => matches.has(member));
      return members.length ? [{ ...group, members }] : [];
    });
  }, [missionGroups, filteredMissions]);
  const totalRows = groups.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = totalRows === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const pageEnd = Math.min(safePage * pageSize, totalRows);
  const pagedGroups = groups.slice(pageStart === 0 ? 0 : pageStart - 1, pageEnd);

  const content = (
    <div className="p-3 sm:p-4 lg:p-5 space-y-4 min-h-screen">
      {/* 1. Header with Missions Dropdown */}
      <MissionsHeader
        onCreateNewMission={() => navigate("/missions/create?mode=new")}
        canCreateNewMission={isSuperAdmin}
        showCreateForEmployee={showCreateForEmployee}
        onCreateMissionRequestFor={() => navigate("/missions/create?mode=for_employee")}
        onCreateMissionRequest={() => navigate("/missions/create?mode=self")}
        onOpenSettings={() => navigate("/missions/settings")}
        canManageSettings={!permissionsLoading && canManageMissionSettings(role)}
      />

      {/* 2. One card like the Leave list: filters, table, pagination */}
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border p-4">
          <MissionsFilterBar
            search={search}
            onSearchChange={(value) => { setSearch(value); setPage(1); }}
            selectedType={selectedType}
            onTypeChange={(value) => { setSelectedType(value); setPage(1); }}
            missionTypes={missionTypes}
            selectedStatus={selectedStatus}
            onStatusChange={(value) => { setSelectedStatus(value); setPage(1); }}
            employeeFilters={employeeFilters}
            onEmployeeFiltersChange={(value) => { setEmployeeFilters(value); setPage(1); }}
            dateRange={dateRange}
            onDateRangeChange={(...args) => { handleDateRangePreset(...args); setPage(1); }}
            onExportExcel={handleExportExcel}
            onExportPDF={handleExportPDF}
          />
        </div>

        {loading ? (
          <RecordsTableSkeleton rows={6} />
        ) : (
          <>
            <MissionsTableView
              groups={pagedGroups}
              rowOffset={pageStart - 1}
              onSelectMission={(m) => navigate(`/missions/view/${m.id}`)}
              onDecision={handleMissionDecision}
            />
            <MissionsPagination
              pageStart={pageStart}
              pageEnd={pageEnd}
              totalRows={totalRows}
              page={safePage}
              totalPages={totalPages}
              setPage={setPage}
              pageSize={pageSize}
              setPageSize={setPageSize}
            />
          </>
        )}
      </div>

      {/* 4. Detail Modal */}
      {selectedMission && (
        <MissionDetailModal
          mission={selectedMission}
          onClose={() => setSelectedMission(null)}
        />
      )}

      {/* 5. Create Modal */}
      {showCreateModal && (
        <MissionModal
          isOpen
          formMode={createMode}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            loadData();
          }}
        />
      )}
    </div>
  );
  return <RequestSettingsProvider module="mission">{content}</RequestSettingsProvider>;
}
