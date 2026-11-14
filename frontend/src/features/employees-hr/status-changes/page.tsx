import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { MovementsHeader } from "./components/MovementsHeader";
import { MovementsFilterBar } from "./components/MovementsFilterBar";
import { MovementsTableSkeleton, MovementsTableView } from "./components/MovementsTableView";
import { CreateChangeStatusModal } from "@/features/employees-hr/employees/components/CreateChangeStatusModal";
import { ViewEmployeeChangeStatusDetail } from "./components/ViewEmployeeChangeStatusDetail";
import { ImportChangeStatusModal } from "./components/ImportChangeStatusModal";
import { EditMovementInfoModal } from "@/features/employees-hr/employees/components/overview/movements/EditMovementInfoModal";
import { useMovementsData } from "./hooks/useMovementsData";
import { useMovementsFilter } from "./hooks/useMovementsFilter";
import { deleteMovement, deleteMovements, MovementDeletionError } from "./services/movementService";
import { toast } from "@/components/Toast";
import type { EmployeeMovement } from "./types";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { filterSubordinateEmployees, getSubordinateEmployeeIds } from "@/lib/subordinateUtils";

export default function MovementsPage() {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const {
    movements, employees, branches, workLocations, departments,
    divisions, positions, employeeTypes, employeeLevels,
    contractTypes, jobStatuses, loading, loadData,
  } = useMovementsData();

  const { isLineManager, isAdmin, isSuperAdmin, canViewSalary } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();

  const isSupervisorOnly = Boolean(isLineManager && !isAdmin && !isSuperAdmin);

  const scopedEmployees = useMemo(() => {
    if (isSupervisorOnly && myEmployee) {
      return filterSubordinateEmployees(employees, myEmployee, true);
    }
    return employees;
  }, [employees, isSupervisorOnly, myEmployee]);

  const scopedMovements = useMemo(() => {
    if (isSupervisorOnly && myEmployee) {
      const subIds = getSubordinateEmployeeIds(employees, myEmployee, true);
      return movements.filter((m) => m.employee_id && subIds.has(m.employee_id));
    }
    return movements;
  }, [movements, employees, isSupervisorOnly, myEmployee]);

  const scopedDepts = useMemo(() => {
    if (isSupervisorOnly) {
      return Array.from(new Set(scopedEmployees.map((e) => e.department).filter(Boolean)));
    }
    return departments;
  }, [isSupervisorOnly, scopedEmployees, departments]);

  const scopedDivisions = useMemo(() => {
    if (isSupervisorOnly) {
      return Array.from(new Set(scopedEmployees.map((e) => e.division).filter(Boolean)));
    }
    return divisions;
  }, [isSupervisorOnly, scopedEmployees, divisions]);

  const scopedPositions = useMemo(() => {
    if (isSupervisorOnly) {
      return Array.from(new Set(scopedEmployees.map((e) => e.position).filter(Boolean)));
    }
    return positions;
  }, [isSupervisorOnly, scopedEmployees, positions]);

  const [search, setSearch] = useState<string>("");
  const [filterDateOption, setFilterDateOption] = useState<string>("all");
  const [filterContractType, setFilterContractType] = useState<string[]>([]);
  const [filterJobStatus, setFilterJobStatus] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [filterBranch, setFilterBranch] = useState<string>("");
  const [filterWorkLocation, setFilterWorkLocation] = useState<string>("all");
  const [filterDivision, setFilterDivision] = useState<string>("");
  const [filterDept, setFilterDept] = useState<string>("");
  const [filterRole, setFilterRole] = useState<string>("");
  const [filterEmployeeType, setFilterEmployeeType] = useState<string>("");
  const [filterEmployeeLevel, setFilterEmployeeLevel] = useState<string>("");
  const [showSalary, setShowSalary] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletingBulk, setDeletingBulk] = useState<boolean>(false);

  const [showRecordModal, setShowRecordModal] = useState<boolean>(false);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [selectedMovement, setSelectedMovement] = useState<EmployeeMovement | null>(null);
  const [editingMovement, setEditingMovement] = useState<EmployeeMovement | null>(null);

  const filteredMovements = useMovementsFilter({
    movements: scopedMovements, search, selectedStatus, filterDateOption,
    filterContractType, filterJobStatus, filterBranch, filterWorkLocation,
    filterDivision, filterDept, filterRole, filterEmployeeType, filterEmployeeLevel,
  });

  const allSelected = filteredMovements.length > 0 && filteredMovements.every((m) => selectedIds.has(m.id));
  const isIndeterminate = selectedIds.size > 0 && !allSelected;

  const handleSelectAll = useCallback(() => {
    if (allSelected || selectedIds.size > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredMovements.map((m) => m.id)));
    }
  }, [allSelected, selectedIds.size, filteredMovements]);

  const handleSelectOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const handleDelete = async (m: EmployeeMovement) => {
    try {
      await deleteMovement(m.id);
      toast(appUiText("Record Deleted"), appUiText("Change status record deleted successfully."), "success");
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(m.id);
        return next;
      });
      await loadData();
    } catch (err) {
      toast(appUiText("Delete Failed"), err instanceof Error ? err.message : appUiText("Failed to delete change status record."), "error");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    const confirmed = window.confirm(
      appUiText("Are you sure you want to delete {{value0}} selected change status record{{value1}}? This action cannot be undone.", { value0: (count), value1: (count === 1 ? "" : "s") })
    );
    if (!confirmed) return;

    setDeletingBulk(true);
    try {
      await deleteMovements(Array.from(selectedIds));
      toast(appUiText("Records Deleted"), appUiText("{{value0}} change status record{{value1}} deleted successfully.", { value0: (count), value1: (count === 1 ? "" : "s") }), "success");
      setSelectedIds(new Set());
      await loadData();
    } catch (err) {
      console.error("Bulk delete error:", err);
      if (err instanceof MovementDeletionError) setSelectedIds(new Set(err.failedIds));
      toast(appUiText("Delete Failed"), err instanceof Error ? err.message : appUiText("Failed to delete selected change status records."), "error");
    } finally {
      setDeletingBulk(false);
    }
  };

  if (selectedMovement) {
    return (
      <ViewEmployeeChangeStatusDetail
        movement={selectedMovement}
        onBack={() => setSelectedMovement(null)}
      />
    );
  }

  const editEmp = editingMovement?.employees ? (editingMovement.employees as any) : scopedEmployees[0] || {};

  return (
    <div className="min-h-screen bg-white p-4 sm:p-6 font-sans">
      <MovementsHeader
        movements={filteredMovements}
        onOpenRecordModal={() => setShowRecordModal(true)}
        onOpenSettings={() => navigate("/change-statuses/settings")}
        canManageSettings={!isSupervisorOnly}
      />

      <MovementsFilterBar
        search={search} onSearchChange={setSearch}
        selectedStatus={selectedStatus} onStatusChange={setSelectedStatus}
        showSalary={canViewSalary && showSalary}
        onToggleSalary={canViewSalary ? () => setShowSalary(!showSalary) : undefined}
        onOpenImport={() => setShowImportModal(true)}
        movements={filteredMovements}
        filterDateOption={filterDateOption} onDateOptionChange={setFilterDateOption}
        filterContractType={filterContractType} onContractTypeChange={setFilterContractType}
        filterJobStatus={filterJobStatus} onJobStatusChange={setFilterJobStatus}
        contractTypes={contractTypes} jobStatuses={jobStatuses}
        filterBranch={filterBranch} onBranchChange={setFilterBranch}
        filterWorkLocation={filterWorkLocation} onWorkLocationChange={setFilterWorkLocation}
        filterDivision={filterDivision} onDivisionChange={setFilterDivision}
        filterDept={filterDept} onDeptChange={setFilterDept}
        filterRole={filterRole} onRoleChange={setFilterRole}
        filterEmployeeType={filterEmployeeType} onEmployeeTypeChange={setFilterEmployeeType}
        filterEmployeeLevel={filterEmployeeLevel} onEmployeeLevelChange={setFilterEmployeeLevel}
        branches={branches as any} workSites={workLocations as any}
        divisions={scopedDivisions} depts={scopedDepts} positions={scopedPositions}
        employeeTypes={employeeTypes} employeeLevels={employeeLevels}
        selectedCount={selectedIds.size}
        onBulkDelete={handleBulkDelete}
        isDeleting={deletingBulk}
      />

      {selectedIds.size > 0 && (
        <div className="bg-primary/8 dark:bg-primary/20 border border-primary/25 dark:border-primary/40 rounded px-4 py-2.5 my-3 flex items-center justify-between animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <i className="ri-checkbox-multiple-line text-primary dark:text-blue-300 text-sm" />
            <span className="text-xs font-semibold text-primary dark:text-blue-200">
              {selectedIds.size}{" "}{$ui("change status record")}{selectedIds.size === 1 ? "" : "s"}{$ui("selected")}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={deletingBulk}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-300 dark:border-rose-500/50 text-rose-600 dark:text-rose-400 bg-white text-xs font-medium rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
            >
              <i className="ri-delete-bin-line text-xs" />
              <span>{deletingBulk ? $ui("Deleting...") : $ui("Delete Selected ({{value0}})", { value0: (selectedIds.size) })}</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-input text-foreground bg-white text-xs font-medium rounded hover:bg-accent transition-colors cursor-pointer shadow-2xs"
            >{$ui("Clear")}</button>
          </div>
        </div>
      )}

      <div className="bg-white border-t border-border overflow-hidden">
        {loading ? (
          <MovementsTableSkeleton />
        ) : (
          <MovementsTableView
            movements={filteredMovements}
            selectedIds={selectedIds}
            selectAll={allSelected}
            isIndeterminate={isIndeterminate}
            showSalary={canViewSalary && showSalary}
            onSelectAll={handleSelectAll}
            onSelectOne={handleSelectOne}
            onSelectMovement={(m) => setSelectedMovement(m)}
            onEditMovement={(m) => setEditingMovement(m)}
            onDeleteMovement={handleDelete}
          />
        )}
      </div>

      <CreateChangeStatusModal
        isOpen={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        employees={scopedEmployees}
        branches={branches}
        divisions={scopedDivisions}
        departments={scopedDepts}
        positions={scopedPositions}
        onSuccess={loadData}
      />
      <ImportChangeStatusModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        employees={scopedEmployees}
        branches={branches}
        workLocations={workLocations}
        movements={scopedMovements}
        onSuccess={loadData}
      />
      {editingMovement && (
        <EditMovementInfoModal open={Boolean(editingMovement)} onClose={() => setEditingMovement(null)} employee={editEmp} movement={editingMovement} onSaved={() => { setEditingMovement(null); loadData(); }} />
      )}
    </div>
  );
}
