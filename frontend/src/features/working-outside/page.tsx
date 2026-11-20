import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "./types";
import { useWorkingOutsideData } from "./hooks/useWorkingOutsideData";
import { fetchAllOutsideWork } from "./services/outsideWorkService";
import { MissionsHeader } from "@/features/missions";
import { MissionsFilterBar } from "@/features/missions";
import { OutsideWorkTableView } from "./components/OutsideWorkTableView";
import { OutsideWorkDetailModal } from "./components/OutsideWorkDetailModal";
import CheckInOutModal from "@/features/working-outside/shared/CheckInOutModal";
import { OutsideWorkActiveBanner, MediaLightboxModal } from "@/features/self-service";
import { RecordsTableSkeleton } from "@/features/missions";
import { WorkingOutsideCheckInActions } from "./components/WorkingOutsideCheckInActions";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

export default function WorkingOutsidePage() {
  const $ui = useAppUiText();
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

  return (
    <div className="min-h-screen bg-white p-4 sm:p-6 font-sans space-y-4 max-w-[1600px] mx-auto">
      {activeOutsideRecord && <OutsideWorkActiveBanner activeRecord={activeOutsideRecord} />}

      {/* Working Outside check-in / out is independent of normal attendance. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted-foreground">
          {$ui("Check in and out for Working Outside. Normal Attendance is not affected.")}
        </p>
        <WorkingOutsideCheckInActions
          activeRecord={activeOutsideRecord}
          employeeName={myEmployee ? formatKhmerFullName(myEmployee) : ""}
          employeeCode={myEmployee?.employee_code ?? null}
          onRefresh={loadData}
        />
      </div>

      <MissionsHeader
        title={$ui("Working Outside")}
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
          task={checkInOutData.task}
          mode={checkInOutData.mode}
          onClose={() => setCheckInOutTask(null)}
          onDone={handleCheckInOutComplete}
          showToast={(type, message) => toast(type === "error" ? appUiText("Error") : appUiText("Success"), message, type as any)}
        />
      )}

      {lightbox && <MediaLightboxModal lightbox={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}
