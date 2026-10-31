import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { usePermissions } from "@/hooks/usePermissions";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useBranchScope } from "@/context/BranchContext";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";

import type { MissionRecord } from "./types";
import { fetchAllMissions, fetchMissionById, deleteMission } from "./services/missionService";
import { MissionsHeader } from "./components/MissionsHeader";
import { MissionsFilterBar } from "./components/MissionsFilterBar";
import { MissionsTableView } from "./components/MissionsTableView";
import { MissionDetailModal } from "./components/MissionDetailModal";
import { MissionModal } from "./components/MissionModal";
import CheckInOutModal from "@/features/operations/tasks/CheckInOutModal";

export default function MissionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAdmin, isSuperAdmin, isLineManager } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { targetBranch } = useBranchScope();

  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState<"self" | "for_employee">("for_employee");
  const [selectedMission, setSelectedMission] = useState<MissionRecord | null>(null);
  const [checkInOutData, setCheckInOutTask] = useState<{ task: any; mode: "check_in" | "check_out" } | null>(null);

  const isSupervisorOnly = Boolean(isLineManager && !isAdmin && !isSuperAdmin);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const all = await fetchAllMissions();
      setMissions(all);
    } catch (err) {
      console.error("Failed to load missions:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const modalParam = searchParams.get("modal") || searchParams.get("create");
    if (modalParam) {
      setCreateMode(modalParam === "self" ? "self" : "for_employee");
      setShowCreateModal(true);
    }
  }, [searchParams]);

  const scopedMissions = useMemo(() => {
    let list = missions;
    if (isSupervisorOnly && myEmployee) {
      const allEmps = missions.map((m) => m.employees).filter(Boolean) as any[];
      const subIds = getSubordinateEmployeeIds(allEmps, myEmployee, true);
      list = list.filter((m) => m.assigned_to && subIds.has(m.assigned_to));
    }
    if (targetBranch) {
      list = list.filter(
        (m) =>
          ((m.employees as any)?.branch_id === targetBranch) ||
          (myEmployee && (m.assigned_to === myEmployee.id || m.assigned_by === myEmployee.id))
      );
    }
    return list;
  }, [missions, isSupervisorOnly, myEmployee, targetBranch]);

  const missionTypes = useMemo(() => {
    const set = new Set<string>();
    scopedMissions.forEach((m) => m.mission_type && set.add(m.mission_type));
    ["Official Mission", "Working Outside", "Training Mission", "Client Visit", "Field Survey"].forEach((t) => set.add(t));
    return Array.from(set).sort();
  }, [scopedMissions]);

  const filteredMissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedMissions.filter((m) => {
      if (selectedType && m.mission_type !== selectedType) return false;
      if (q) {
        const emp = m.employees as any;
        const empName = `${emp?.first_name || ""} ${emp?.last_name || ""} ${emp?.display_name || ""}`.toLowerCase();
        const code = (emp?.employee_code || emp?.biometric_user_id || "").toLowerCase();
        const subject = (m.title || "").toLowerCase();
        const type = (m.mission_type || "").toLowerCase();
        const address = (m.work_address || "").toLowerCase();
        return empName.includes(q) || code.includes(q) || subject.includes(q) || type.includes(q) || address.includes(q);
      }
      return true;
    });
  }, [scopedMissions, search, selectedType]);

  const handleDelete = async (m: MissionRecord) => {
    if (!window.confirm(`Are you sure you want to delete "${m.title}"?`)) return;
    try {
      await deleteMission(m.id);
      toast("Deleted", "Record deleted successfully.", "success");
      loadData();
    } catch (err: any) {
      toast("Error", err.message || "Failed to delete record.", "error");
    }
  };

  const handleCheckInOutComplete = async () => {
    setCheckInOutTask(null);
    await loadData();
    if (selectedMission) {
      const fresh = await fetchMissionById(selectedMission.id);
      if (fresh) setSelectedMission(fresh);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 p-4 sm:p-6 font-sans space-y-4">
      <MissionsHeader
        title="Missions"
        onCreateNewMission={() => navigate("/missions/create")}
        onCreateMissionRequest={() => navigate("/missions/create?mode=self")}
        onCreateMissionRequestFor={() => navigate("/missions/create?mode=for_employee")}
        onCreateWorkingOutside={undefined}
        onCreateWorkingOutsideRequest={undefined}
        hideMissionMenu={false}
        onOpenSettings={() => navigate("/missions/settings")}
        canManageSettings={!isSupervisorOnly}
      />

      <MissionsFilterBar
        search={search}
        onSearchChange={setSearch}
        selectedType={selectedType}
        onTypeChange={setSelectedType}
        missionTypes={missionTypes}
        missionsCount={filteredMissions.length}
      />

      <div className="bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <div className="w-8 h-8 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-medium text-slate-500">Loading missions...</p>
          </div>
        ) : (
          <MissionsTableView
            missions={filteredMissions}
            onSelectMission={(m) => setSelectedMission(m)}
            onCheckInOut={(m, mode) => setCheckInOutTask({ task: m, mode })}
            onDeleteMission={handleDelete}
            canManage={!isSupervisorOnly || Boolean(myEmployee)}
          />
        )}
      </div>

      {showCreateModal && (
        <MissionModal
          isOpen={showCreateModal}
          onClose={() => {
            setShowCreateModal(false);
            if (searchParams.get("modal") || searchParams.get("create")) {
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.delete("modal");
                next.delete("create");
                return next;
              });
            }
          }}
          formMode={createMode}
          currentEmployee={myEmployee}
          onSuccess={() => { setShowCreateModal(false); loadData(); }}
        />
      )}

      {selectedMission && (
        <MissionDetailModal
          mission={selectedMission}
          onClose={() => setSelectedMission(null)}
          onCheckInOut={(m, mode) => setCheckInOutTask({ task: m, mode })}
        />
      )}

      {checkInOutData && (
        <CheckInOutModal
          task={checkInOutData.task}
          taskId={checkInOutData.task.id}
          employeeId={checkInOutData.task.assigned_to}
          showToast={(type, message) => toast(type === "error" ? "Error" : "Success", message, type === "error" ? "error" : "success")}
          mode={checkInOutData.mode}
          onClose={() => setCheckInOutTask(null)}
          onDone={handleCheckInOutComplete}
        />
      )}

      {lightbox && (
        <MediaLightboxModal
          url={lightbox.url}
          type={lightbox.type}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
