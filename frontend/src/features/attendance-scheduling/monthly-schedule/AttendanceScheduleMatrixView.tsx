import { useState, useEffect, memo } from "react";
import { ScheduleMatrixHoverTooltip, type HoveredCellState } from "./ScheduleMatrixHoverTooltip";
import { useAttendanceScheduleMatrix } from "./useAttendanceScheduleMatrix";
import { ScheduleMatrixHeader } from "./ScheduleMatrixHeader";
import { ScheduleMatrixToolbar } from "./ScheduleMatrixToolbar";
import { ScheduleMatrixTable } from "./ScheduleMatrixTable";
import { ScheduleMatrixNoSchedules } from "./ScheduleMatrixNoSchedules";
import { ScheduleMatrixContextMenu, type ContextMenuTarget } from "./ScheduleMatrixContextMenu";
import { ScheduleMatrixModalsContainer } from "./ScheduleMatrixModalsContainer";
import type { MatrixViewMode } from "./types";

interface AttendanceScheduleMatrixViewProps {
  onNavigateToTemplates?: () => void;
  onNavigateToShifts?: () => void;
  onViewModeChange?: (mode: string) => void;
  onViewAttendanceLog?: (target: ContextMenuTarget) => void;
}

export const AttendanceScheduleMatrixView = memo(function AttendanceScheduleMatrixView({
  onNavigateToTemplates,
  onNavigateToShifts,
  onViewModeChange,
  onViewAttendanceLog,
}: AttendanceScheduleMatrixViewProps) {
  const {
    prevMonth,
    nextMonth,
    monthStartYMD,
    monthEndYMD,
    todayYMD,
    goToMonth,
    dayColumns,
    scheduledEmployees,
    unscheduledEmployees,
    departmentList,
    branches,
    workLocations,
    divisionList,
    positionList,
    employeeTypeList,
    employeeLevelList,
    search,
    setSearch,
    filterBranch,
    setFilterBranch,
    filterDivision,
    setFilterDivision,
    filterDept,
    setFilterDept,
    filterWorkLocation,
    setFilterWorkLocation,
    filterRole,
    setFilterRole,
    filterEmploymentType,
    setFilterEmploymentType,
    filterEmployeeLevel,
    setFilterEmployeeLevel,
    activeTab,
    setActiveTab,
    selectedIds,
    toggleSelectAll,
    toggleSelectOne,
    loading,
  } = useAttendanceScheduleMatrix();

  const [matrixViewMode, setMatrixViewMode] = useState<MatrixViewMode>("timesheet");
  const [hoveredCell, setHoveredCell] = useState<HoveredCellState | null>(null);
  const [contextMenu, setContextMenu] = useState<{ position: { x: number; y: number }; target: ContextMenuTarget } | null>(null);
  const [logModalTarget, setLogModalTarget] = useState<ContextMenuTarget | null>(null);
  const [leaveModal, setLeaveModal] = useState<{ target: ContextMenuTarget; mode: "self" | "for_employee" } | null>(null);
  const [missionModal, setMissionModal] = useState<{ target: ContextMenuTarget; mode: "self" | "for_employee" } | null>(null);

  useEffect(() => {
    if (!hoveredCell) return;
    const dismiss = () => setHoveredCell(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [hoveredCell]);

  const handleCellClick = (data: any) => {
    const currentCode = data.currentCode || data.code || "OFF";
    setContextMenu({ position: { x: data.x, y: data.y }, target: { ...data, currentCode } });
  };

  return (
    <div className="space-y-4">
      <ScheduleMatrixHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unscheduledCount={unscheduledEmployees.length}
      />

      <ScheduleMatrixToolbar
        search={search}
        setSearch={setSearch}
        prevMonth={prevMonth}
        nextMonth={nextMonth}
        monthStartYMD={monthStartYMD}
        monthEndYMD={monthEndYMD}
        todayYMD={todayYMD}
        onApplyMonthRange={(bounds) => goToMonth(new Date(`${bounds.start}T00:00:00`))}
        filterBranch={filterBranch}
        setFilterBranch={setFilterBranch}
        filterDivision={filterDivision}
        setFilterDivision={setFilterDivision}
        divisionList={divisionList}
        filterDept={filterDept}
        setFilterDept={setFilterDept}
        filterWorkLocation={filterWorkLocation}
        setFilterWorkLocation={setFilterWorkLocation}
        filterRole={filterRole}
        setFilterRole={setFilterRole}
        filterEmploymentType={filterEmploymentType}
        setFilterEmploymentType={setFilterEmploymentType}
        filterEmployeeLevel={filterEmployeeLevel}
        setFilterEmployeeLevel={setFilterEmployeeLevel}
        departmentList={departmentList}
        branches={branches}
        workLocations={workLocations}
        positionList={positionList}
        employeeTypeList={employeeTypeList}
        employeeLevelList={employeeLevelList}
        matrixViewMode={matrixViewMode}
        setMatrixViewMode={setMatrixViewMode}
        onViewModeChange={onViewModeChange}
      />

      {activeTab === "schedules" ? (
        <ScheduleMatrixTable
          loading={loading}
          dayColumns={dayColumns}
          scheduledEmployees={scheduledEmployees}
          selectedIds={selectedIds}
          matrixViewMode={matrixViewMode}
          toggleSelectAll={toggleSelectAll}
          toggleSelectOne={toggleSelectOne}
          onCellClick={handleCellClick}
          onCellHover={setHoveredCell}
        />
      ) : (
        <ScheduleMatrixNoSchedules
          unscheduledEmployees={unscheduledEmployees}
          onNavigateToTemplates={onNavigateToTemplates}
        />
      )}

      {hoveredCell && !contextMenu && <ScheduleMatrixHoverTooltip cell={hoveredCell} />}

      <ScheduleMatrixContextMenu
        position={contextMenu?.position || null}
        target={contextMenu?.target || null}
        onClose={() => setContextMenu(null)}
        onViewAttendanceLog={() => {
          if (contextMenu?.target) {
            if (onViewAttendanceLog) onViewAttendanceLog(contextMenu.target);
            else setLogModalTarget(contextMenu.target);
          }
        }}
        onCreateLeave={(mode) => {
          if (contextMenu?.target) setLeaveModal({ target: contextMenu.target, mode });
        }}
        onCreateMission={(mode) => {
          if (contextMenu?.target) setMissionModal({ target: contextMenu.target, mode });
        }}
      />

      <ScheduleMatrixModalsContainer
        logModalTarget={logModalTarget}
        leaveModal={leaveModal}
        missionModal={missionModal}
        onCloseLog={() => setLogModalTarget(null)}
        onCloseLeave={() => setLeaveModal(null)}
        onCloseMission={() => setMissionModal(null)}
      />
    </div>
  );
});
