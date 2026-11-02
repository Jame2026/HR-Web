import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "./types";
import { useWorkingOutsideData } from "./hooks/useWorkingOutsideData";
import { fetchAllOutsideWork } from "./services/outsideWorkService";
import { MissionsHeader } from "../missions/components/MissionsHeader";
import { OutsideWorkTableView } from "../missions/components/OutsideWorkTableView";
import { OutsideWorkDetailView } from "./components/OutsideWorkDetailView";
import CheckInOutModal from "@/features/operations/tasks/CheckInOutModal";
import { OutsideWorkActiveBanner } from "@/features/self-service/self-service/components/outside-work/OutsideWorkActiveBanner";
import { MediaLightboxModal } from "@/features/self-service/self-service/components/outside-work/MediaLightboxModal";
import { AttendanceDateRangePicker } from "@/features/time-attendance/attendance/components/AttendanceDateRangePicker";
import { RecordsTableSkeleton } from "../missions/components/RecordsTableSkeleton";

export default function WorkingOutsidePage() {
  const navigate = useNavigate();
  const {
    loading,
    activeOutsideRecord,
    filterDatePreset,
    setFilterDatePreset,
    singleDate,
    setSingleDate,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    todayYMD,
    searchQuery,
    setSearchQuery,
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
            taskId={checkInOutData.task.id}
            employeeId={checkInOutData.task.assigned_to}
            task={checkInOutData.task}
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

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 p-4 sm:p-6 font-sans space-y-4">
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

      <div className="flex items-center justify-between pb-1 flex-wrap gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <AttendanceDateRangePicker
            filterDatePreset={filterDatePreset}
            setFilterDatePreset={setFilterDatePreset}
            singleDate={singleDate}
            setSingleDate={setSingleDate}
            fromDate={fromDate}
            setFromDate={setFromDate}
            toDate={toDate}
            setToDate={setToDate}
            todayYMD={todayYMD}
          />

          <div className="flex items-center rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 h-8 w-56 md:w-64 focus-within:border-[#253C7D] shadow-2xs">
            <i className="ri-search-line text-slate-400 text-xs mr-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="flex-1 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 bg-transparent focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? <RecordsTableSkeleton columns={10} /> : (
        <OutsideWorkTableView
          records={filteredRecords}
          onSelectRecord={(r) => setSelectedRecord(r)}
          onCheckOut={(r) => setCheckInOutTask({ task: r, mode: "check_out" })}
          onDeleteRecord={handleDelete}
          canManage={!isSupervisorOnly || Boolean(myEmployee)}
        />
      )}

      {checkInOutData && (
        <CheckInOutModal
          taskId={checkInOutData.task.id}
          employeeId={checkInOutData.task.assigned_to}
          task={checkInOutData.task}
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
