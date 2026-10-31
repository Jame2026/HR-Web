import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { MissionRecord } from "./types";
import { useWorkingOutsideData } from "./hooks/useWorkingOutsideData";
import { fetchAllOutsideWork } from "./services/outsideWorkService";
import { MissionsHeader } from "../missions/components/MissionsHeader";
import { OutsideWorkTableView } from "../missions/components/OutsideWorkTableView";
import { OutsideWorkDetailView } from "./components/OutsideWorkDetailView";
import CheckInOutModal from "@/features/operations/tasks/CheckInOutModal";
import { OutsideWorkActiveBanner } from "@/features/self-service/self-service/components/outside-work/OutsideWorkActiveBanner";
import { OutsideWorkCard, type OutsideWorkRecord } from "@/features/self-service/self-service/components/outside-work/OutsideWorkCard";
import { MediaLightboxModal } from "@/features/self-service/self-service/components/outside-work/MediaLightboxModal";

export default function WorkingOutsidePage() {
  const navigate = useNavigate();
  const {
    loading,
    activeOutsideRecord,
    filterMonth,
    setFilterMonth,
    monthOptions,
    filteredByMonth,
    isSupervisorOnly,
    isAdmin,
    isSuperAdmin,
    isEmployee,
    myEmployee,
    setRecords,
    loadData,
    handleDelete,
  } = useWorkingOutsideData();

  const [outsideSubView, setOutsideSubView] = useState<"table" | "cards">("table");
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
            task={checkInOutData.task}
            mode={checkInOutData.mode}
            onClose={() => setCheckInOutTask(null)}
            onDone={handleCheckInOutComplete}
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

      <div className="flex items-center justify-between pb-1 flex-wrap gap-2">
        <select
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 shadow-2xs focus:outline-hidden focus:ring-1 focus:ring-[#253C7D]"
        >
          {monthOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setOutsideSubView("table")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              outsideSubView === "table" ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-800"
            }`}
          >
            <i className="ri-table-line text-xs" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setOutsideSubView("cards")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              outsideSubView === "cards" ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-800"
            }`}
          >
            <i className="ri-grid-line text-xs" />
            Cards
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <div className="w-8 h-8 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-medium text-slate-500">Loading working outside records...</p>
        </div>
      ) : outsideSubView === "table" ? (
        <OutsideWorkTableView
          records={filteredByMonth}
          onSelectRecord={(r) => setSelectedRecord(r)}
          onCheckOut={(r) => setCheckInOutTask({ task: r, mode: "check_out" })}
          onDeleteRecord={handleDelete}
          canManage={!isSupervisorOnly || Boolean(myEmployee)}
        />
      ) : filteredByMonth.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 bg-slate-50/80 dark:bg-slate-900/40 rounded-2xl text-slate-400 dark:text-slate-500 border border-slate-100 dark:border-slate-800">
          <i className="ri-map-pin-user-line text-3xl mb-2 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No working outside records</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">No punch logs found for this period</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredByMonth.map((r) => (
            <OutsideWorkCard
              key={r.id}
              record={r as unknown as OutsideWorkRecord}
              onOpenLightbox={(url, type) => setLightbox({ url, type })}
            />
          ))}
        </div>
      )}

      {checkInOutData && (
        <CheckInOutModal
          task={checkInOutData.task}
          mode={checkInOutData.mode}
          onClose={() => setCheckInOutTask(null)}
          onDone={handleCheckInOutComplete}
        />
      )}

      {lightbox && <MediaLightboxModal lightbox={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}
