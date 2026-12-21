import { useState, useEffect, memo } from "react";
import { usePermissions } from "@/features/auth";
import { ScheduleMatrixHoverTooltip, type HoveredCellState } from "./ScheduleMatrixHoverTooltip";
import { useAttendanceScheduleMatrix } from "./useAttendanceScheduleMatrix";
import { ScheduleMatrixHeader } from "./ScheduleMatrixHeader";
import { ScheduleMatrixToolbar } from "./ScheduleMatrixToolbar";
import { ScheduleMatrixTable } from "./ScheduleMatrixTable";
import { ScheduleMatrixNoSchedules } from "./ScheduleMatrixNoSchedules";
import { ScheduleMatrixContextMenu, type ContextMenuTarget } from "./ScheduleMatrixContextMenu";
import type { MatrixViewMode } from "./types";

interface AttendanceScheduleMatrixViewProps {
  onCreateNew?: () => void;
  onNavigateToTemplates?: () => void;
  onViewAttendanceLog?: (target: ContextMenuTarget) => void;
}

export const AttendanceScheduleMatrixView = memo(function AttendanceScheduleMatrixView({
  onNavigateToTemplates,
  onCreateNew,
  onViewAttendanceLog,
}: AttendanceScheduleMatrixViewProps) {
  const { can, isSuperAdmin } = usePermissions();
  const canEditSchedule = isSuperAdmin || can("shifts");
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
    rawEmployees,
    availableShifts,
    handleUpdateCell,
  } = useAttendanceScheduleMatrix();

  const [matrixViewMode, setMatrixViewMode] = useState<MatrixViewMode>("timesheet");
  const [hoveredCell, setHoveredCell] = useState<HoveredCellState | null>(null);
  const [contextMenu, setContextMenu] = useState<{ position: { x: number; y: number }; target: ContextMenuTarget } | null>(null);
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

  const updateScheduleCell = (
    action: Parameters<typeof handleUpdateCell>[2]
  ) => {
    const target = contextMenu?.target;
    if (!target) return;
    handleUpdateCell(target.empId, target.dateString, action).catch(() => undefined);
  };

  return (
    <div className="space-y-4">
      <ScheduleMatrixHeader
        onCreateNew={canEditSchedule ? onCreateNew : undefined}
        onNavigateToTemplates={onNavigateToTemplates}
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
        showLog
        employee={rawEmployees.find(employee => employee.id === contextMenu?.target.empId)}
        onViewAttendanceLog={onViewAttendanceLog}
        canEditSchedule={canEditSchedule}
        availableShifts={availableShifts}
        onSelectShift={(shiftId) => updateScheduleCell({ kind: "shift", shiftId })}
        onSetDayOff={() => updateScheduleCell({ kind: "off" })}
        onClearAssignment={() => updateScheduleCell({ kind: "clear" })}
      />

    </div>
  );
});
