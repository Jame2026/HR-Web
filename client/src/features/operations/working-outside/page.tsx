import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "./types";
import { toast } from "@/components/Toast";
import { useWorkingOutsideData } from "./hooks/useWorkingOutsideData";
import { fetchAllOutsideWork } from "./services/outsideWorkService";
import { MissionsHeader } from "../missions/components/MissionsHeader";
import { MissionsFilterBar } from "../missions/components/MissionsFilterBar";
import { OutsideWorkTableView } from "../missions/components/OutsideWorkTableView";
import { OutsideWorkDetailModal } from "./components/OutsideWorkDetailModal";
import CheckInOutModal from "@/features/operations/tasks/CheckInOutModal";
import { OutsideWorkActiveBanner } from "@/features/self-service/self-service/components/outside-work/OutsideWorkActiveBanner";
import { MediaLightboxModal } from "@/features/self-service/self-service/components/outside-work/MediaLightboxModal";
import { RecordsTableSkeleton } from "../missions/components/RecordsTableSkeleton";

export default function WorkingOutsidePage() {
  const navigate = useNavigate();
  const {
    loading,
    activeOutsideRecord,
    searchQuery,
    setSearchQuery,
    selectedType,
    setSelectedType,
    selectedFilter,
    setSelectedFilter,
    selectedStatus,
    setSelectedStatus,
    dateRange,
    workTypes,
    handleDateRangePreset,
    handleExportExcel,
    filteredRecords,
    isSupervisorOnly,
    isAdmin,
    isSuperAdmin,
    isEmployee,
    myEmployee,
    setRecords,
    loadData,
    handleDelete,
  } = useWorkingOutsideData();

  const [lightbox, setLightbox] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<MissionRecord | null>(null);
  const [checkInOutData, setCheckInOutTask] = useState<{ task: any; mode: "check_in" | "check_out" } | null>(null);

  const handleCheckInOutComplete = async () => {
    setCheckInOutTask(null);
    try {
      const data = await fetchAllOutsideWork();
      setRecords(data);
      if (selectedRecord) {
        const refreshed = data.find((r) => r.id === selectedRecord.id);
        if (refreshed) setSelectedRecord(refreshed);
      }
    } catch {
      await loadData();
    }
  };

<<<<<<< HEAD
=======
  if (selectedRecord) {
    return (
      <div className="min-h-screen bg-white dark:bg-slate-950 p-4 sm:p-6 font-sans">
        <OutsideWorkDetailView
          record={selectedRecord}
          onBack={() => setSelectedRecord(null)}
          onCheckOut={(r) => setCheckInOutTask({ task: r, mode: "check_out" })}
          onOpenLightbox={(url, type) => setLightbox({ url, type })}
        />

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

        {lightbox && <MediaLightboxModal lightbox={lightbox} onClose={() => setLightbox(null)} />}
      </div>
    );
  }

>>>>>>> c1e7d4fb (fix code)
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 p-4 sm:p-6 font-sans space-y-4 max-w-[1600px] mx-auto">
      {activeOutsideRecord && <OutsideWorkActiveBanner activeRecord={activeOutsideRecord} />}

      <MissionsHeader
        title="Working Outside"
        onCreateNewMission={undefined}
        onCreateMissionRequest={undefined}
        onCreateMissionRequestFor={undefined}
        onCreateWorkingOutside={(isAdmin || isSuperAdmin) ? () => navigate("/working-outside/create") : undefined}
        onCreateWorkingOutsideRequest={(isEmployee || isSuperAdmin) ? () => navigate("/working-outside/request") : undefined}
        hideMissionMenu
        onOpenSettings={() => navigate("/missions/settings")}
        canManageSettings={!isSupervisorOnly}
      />

      {/* Filter Bar with Search, Cloud Sync, Excel Export, Dropdowns, and Custom Date Range */}
      <MissionsFilterBar
        search={searchQuery}
        onSearchChange={setSearchQuery}
        selectedType={selectedType}
        onTypeChange={setSelectedType}
        missionTypes={workTypes}
        selectedFilter={selectedFilter}
        onFilterChange={setSelectedFilter}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        dateRange={dateRange}
        onDateRangeChange={handleDateRangePreset}
        onExportExcel={handleExportExcel}
        onRefresh={loadData}
      />

      {loading ? (
        <RecordsTableSkeleton columns={10} />
      ) : (
        <OutsideWorkTableView
          records={filteredRecords}
          onSelectRecord={(r) => setSelectedRecord(r)}
          onCheckOut={(r) => setCheckInOutTask({ task: r, mode: "check_out" })}
          onDeleteRecord={handleDelete}
          canManage={!isSupervisorOnly || Boolean(myEmployee)}
        />
      )}

      {selectedRecord && (
        <OutsideWorkDetailModal
          record={selectedRecord}
          onBack={() => setSelectedRecord(null)}
          onCheckOut={(r) => setCheckInOutTask({ task: r, mode: "check_out" })}
          onOpenLightbox={(url, type) => setLightbox({ url, type })}
        />
      )}

      {checkInOutData && (
        <CheckInOutModal
          taskId={checkInOutData.task.id}
          employeeId={checkInOutData.task.assigned_to}
          task={checkInOutData.task}
          taskId={checkInOutData.task.id}
          showToast={(type, message) => toast(type === "error" ? "Error" : "Success", message, type === "error" ? "error" : "success")}
          mode={checkInOutData.mode}
          recordTable="working-outside"
          onClose={() => setCheckInOutTask(null)}
          onDone={handleCheckInOutComplete}
          showToast={(type, message) => toast(type === "error" ? "Error" : "Success", message, type as any)}
        />
      )}

      {lightbox && <MediaLightboxModal lightbox={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}
