import React from "react";
import { useNavigate } from "react-router-dom";
import { usePermissions } from "@/hooks/usePermissions";
import { useMissionsData } from "./hooks/useMissionsData";
import { MissionsHeader } from "./components/MissionsHeader";
import { MissionsFilterBar } from "./components/MissionsFilterBar";
import { MissionsTableView } from "./components/MissionsTableView";
import { MissionDetailModal } from "./components/MissionDetailModal";
import { MissionModal } from "./components/MissionModal";
import { RecordsTableSkeleton } from "./components/RecordsTableSkeleton";

export default function MissionsPage() {
  const navigate = useNavigate();
  const { isLineManager } = usePermissions();

  const {
    loading,
    search,
    setSearch,
    selectedType,
    setSelectedType,
    selectedFilter,
    setSelectedFilter,
    selectedStatus,
    setSelectedStatus,
    dateRange,
    missionTypes,
    filteredMissions,
    showCreateModal,
    setShowCreateModal,
    createMode,
    selectedMission,
    setSelectedMission,
    loadData,
    handleDateRangePreset,
    handleVoidMission,
    handleDeleteMission,
    handleExportExcel,
  } = useMissionsData();

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-[1600px] mx-auto min-h-screen">
      {/* 1. Header with Missions Dropdown */}
      <MissionsHeader
        onCreateNewMission={() => navigate("/missions/create")}
        onCreateMissionRequestFor={() => navigate("/missions/create?mode=for_employee")}
        onCreateMissionRequest={() => navigate("/missions/create?mode=self")}
        onOpenSettings={() => navigate("/missions/settings")}
        canManageSettings={!isLineManager}
      />

      {/* 2. Filter Bar with Search, Cloud Sync, and Dropdowns */}
      <MissionsFilterBar
        search={search}
        onSearchChange={setSearch}
        selectedType={selectedType}
        onTypeChange={setSelectedType}
        missionTypes={missionTypes}
        selectedFilter={selectedFilter}
        onFilterChange={setSelectedFilter}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        dateRange={dateRange}
        onDateRangeChange={handleDateRangePreset}
        onExportExcel={handleExportExcel}
        onRefresh={loadData}
      />

      {/* 3. Missions Table */}
      {loading ? (
        <RecordsTableSkeleton rows={6} />
      ) : (
        <MissionsTableView
          missions={filteredMissions}
          onSelectMission={(m) => navigate(`/missions/view/${m.id}`)}
          onVoidMission={handleVoidMission}
          onDeleteMission={handleDeleteMission}
        />
      )}

      {/* 4. Detail Modal */}
      {selectedMission && (
        <MissionDetailModal
          mission={selectedMission}
          onClose={() => setSelectedMission(null)}
        />
      )}

<<<<<<< HEAD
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
=======
      {checkInOutData && (
        <CheckInOutModal
          task={checkInOutData.task}
          taskId={checkInOutData.task.id}
          showToast={(type, message) => toast(type === "error" ? "Error" : "Success", message, type === "error" ? "error" : "success")}
          mode={checkInOutData.mode}
          onClose={() => setCheckInOutTask(null)}
          onDone={handleCheckInOutComplete}
        />
      )}

>>>>>>> c1e7d4fb (fix code)
    </div>
  );
}
