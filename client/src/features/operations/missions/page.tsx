import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { usePermissions } from "@/hooks/usePermissions";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useBranchScope } from "@/context/BranchContext";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";

import type { MissionRecord } from "./types";
import { fetchAllMissions, deleteMission } from "./services/missionService";
import { MissionsHeader } from "./components/MissionsHeader";
import { MissionsFilterBar } from "./components/MissionsFilterBar";
import { MissionsTableView } from "./components/MissionsTableView";
import { MissionDetailModal } from "./components/MissionDetailModal";
import { MissionModal } from "./components/MissionModal";
import CheckInOutModal from "@/features/operations/tasks/CheckInOutModal";

import { OutsideWorkActiveBanner } from "@/features/self-service/self-service/components/outside-work/OutsideWorkActiveBanner";
import { OutsideWorkStats } from "@/features/self-service/self-service/components/outside-work/OutsideWorkStats";
import { OutsideWorkCard, type OutsideWorkRecord } from "@/features/self-service/self-service/components/outside-work/OutsideWorkCard";
import { MediaLightboxModal } from "@/features/self-service/self-service/components/outside-work/MediaLightboxModal";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function MissionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isLineManager, isAdmin, isSuperAdmin, isEmployee } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { targetBranch } = useBranchScope();

  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("");

  const currentTab = searchParams.get("tab") || "missions";
  const viewMode = currentTab === "working-outside" ? "cards" : "table";

  const setViewMode = (mode: "table" | "cards") => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (mode === "cards") {
        next.set("tab", "working-outside");
      } else {
        next.delete("tab");
      }
      return next;
    });
  };

  // Active outside work record (for currently checked-in session)
  const [activeOutsideRecord, setActiveOutsideRecord] = useState<OutsideWorkRecord | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; type: "image" | "video" } | null>(null);

  // Month filter for cards view
  const [filterMonth, setFilterMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  // Modals state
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

      // Check if current user has an active outside work session
      if (myEmployee?.id) {
        const { data: active } = await supabase
          .from("tasks")
          .select("id, title, work_status, work_checked_in_at, work_checked_out_at, work_address, work_lat, work_lng, work_image_url, work_media_urls, work_check_out_address, work_check_out_lat, work_check_out_lng, work_check_out_image_url, work_check_out_media_urls")
          .eq("assigned_to", myEmployee.id)
          .eq("is_outside_work", true)
          .eq("work_status", "checked_in")
          .is("deleted_at", null)
          .maybeSingle();

        setActiveOutsideRecord(active as OutsideWorkRecord | null);
      }
    } catch (err) {
      console.error("Failed to load missions:", err);
    } finally {
      setLoading(false);
    }
  }, [myEmployee?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const modalParam = searchParams.get("modal") || searchParams.get("create");
    if (modalParam) {
      if (modalParam === "self") setCreateMode("self");
      else setCreateMode("for_employee");
      setShowCreateModal(true);
    }
  }, [searchParams]);

  // Line Manager and Branch scoping
  const scopedMissions = useMemo(() => {
    let list = missions;

    // Line manager supervisor scoping
    if (isSupervisorOnly && myEmployee) {
      const allEmps = missions.map((m) => m.employees).filter(Boolean) as any[];
      const subIds = getSubordinateEmployeeIds(allEmps, myEmployee, true);
      list = list.filter((m) => m.assigned_to && subIds.has(m.assigned_to));
    }

    // Branch scoping
    if (targetBranch) {
      list = list.filter(
        (m) =>
          ((m.employees as any)?.branch_id === targetBranch) ||
          (myEmployee && (m.assigned_to === myEmployee.id || m.assigned_by === myEmployee.id))
      );
    }

    return list;
  }, [missions, isSupervisorOnly, myEmployee, targetBranch]);

  // Unique Mission Types
  const missionTypes = useMemo(() => {
    const set = new Set<string>();
    scopedMissions.forEach((m) => m.mission_type && set.add(m.mission_type));
    ["Official Mission", "Working Outside", "Training Mission", "Client Visit", "Field Survey"].forEach((t) => set.add(t));
    return Array.from(set).sort();
  }, [scopedMissions]);

  // Filtered Missions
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

        return (
          empName.includes(q) ||
          code.includes(q) ||
          subject.includes(q) ||
          type.includes(q) ||
          address.includes(q)
        );
      }

      return true;
    });
  }, [scopedMissions, search, selectedType]);

  // Outside work records for cards view (filtered by month)
  const outsideCardsRecords = useMemo(() => {
    return filteredMissions.filter((m) => {
      const checkInDate = m.work_checked_in_at || m.from_date || m.created_at;
      if (!checkInDate) return false;
      const ym = checkInDate.slice(0, 7);
      return ym === filterMonth;
    }) as unknown as OutsideWorkRecord[];
  }, [filteredMissions, filterMonth]);

  const totalDuration = outsideCardsRecords.reduce((sum, r) => {
    if (r.work_checked_in_at && r.work_checked_out_at) {
      return sum + (new Date(r.work_checked_out_at).getTime() - new Date(r.work_checked_in_at).getTime());
    }
    return sum;
  }, 0);
  const totalHours = totalDuration / 3600000;
  const completedCount = outsideCardsRecords.filter((r) => r.work_status === "checked_out").length;

  const monthOptions: { value: string; label: string }[] = useMemo(() => {
    const options: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      options.push({ value: val, label: `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}` });
    }
    return options;
  }, []);

  const handleDelete = async (m: MissionRecord) => {
    if (!window.confirm(`Are you sure you want to delete mission "${m.title}"?`)) return;
    try {
      await deleteMission(m.id);
      toast("Deleted", "Mission record deleted successfully.", "success");
      loadData();
    } catch (err: any) {
      toast("Error", err.message || "Failed to delete mission.", "error");
    }
  };

  const handleCheckInOutComplete = async () => {
    setCheckInOutTask(null);
    await loadData();
    if (selectedMission) {
      const { data: fresh } = await supabase
        .from("tasks")
        .select(
          "id, title, description, assigned_to, assigned_by, status, priority, due_date, completed_at, created_at, is_outside_work, work_status, work_checked_in_at, work_checked_out_at, work_lat, work_lng, work_accuracy_m, work_address, work_image_url, work_check_out_lat, work_check_out_lng, work_check_out_accuracy_m, work_check_out_address, work_check_out_image_url, work_media_urls, work_check_out_media_urls, employees!tasks_assigned_to_fkey(id, first_name, last_name, display_name, full_name, employee_code, biometric_user_id, department, avatar_url, branch_id)"
        )
        .eq("id", selectedMission.id)
        .maybeSingle();
      if (fresh) setSelectedMission(fresh as any);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 p-4 sm:p-6 font-sans space-y-4">
      {/* Active Working Outside Banner (if checked in) */}
      {activeOutsideRecord && (
        <OutsideWorkActiveBanner activeRecord={activeOutsideRecord} />
      )}

      {/* Header matching screenshot */}
      <MissionsHeader
        title={viewMode === "cards" ? "Working Outside" : "Missions"}
        onCreateNewMission={() => navigate("/missions/create")}
        onCreateMissionRequest={() => navigate("/missions/create?mode=self")}
        onCreateMissionRequestFor={() => navigate("/missions/create?mode=for_employee")}
        onCreateWorkingOutside={viewMode === "cards" && (isAdmin || isSuperAdmin) ? () => navigate("/working-outside/create") : undefined}
        onCreateWorkingOutsideRequest={viewMode === "cards" && (isEmployee || isSuperAdmin) ? () => navigate("/working-outside/request") : undefined}
        hideMissionMenu={viewMode === "cards"}
        onOpenSettings={() => navigate("/missions/settings")}
        canManageSettings={!isSupervisorOnly}
      />

      {/* When in Working Outside mode, display Month Filter */}
      {viewMode === "cards" && (
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Month:</span>
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="px-2.5 py-1 border border-slate-200 dark:border-slate-800 rounded-md text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {monthOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Filter Bar matching screenshot (Missions Table view) */}
      {viewMode === "table" && (
        <MissionsFilterBar
          search={search}
          onSearchChange={setSearch}
          selectedType={selectedType}
          onTypeChange={setSelectedType}
          missionTypes={missionTypes}
          missionsCount={filteredMissions.length}
        />
      )}

      {/* Main Content */}
      {viewMode === "table" ? (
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
      ) : (
        <div className="space-y-4 pt-2">
          {/* Stats Bar */}
          <OutsideWorkStats
            totalDays={outsideCardsRecords.length}
            completedCount={completedCount}
            totalHours={totalHours}
          />

          {outsideCardsRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 bg-slate-50/80 dark:bg-slate-900/40 rounded-2xl text-slate-400 dark:text-slate-500 border border-slate-100 dark:border-slate-800">
              <i className="ri-map-pin-user-line text-3xl mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No working outside records</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">No punch logs found for this period</p>
            </div>
          ) : (
            <div className="space-y-3">
              {outsideCardsRecords.map((r) => (
                <OutsideWorkCard
                  key={r.id}
                  record={r}
                  onOpenLightbox={(url, type) => setLightbox({ url, type })}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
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
          onSuccess={() => {
            setShowCreateModal(false);
            loadData();
          }}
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
