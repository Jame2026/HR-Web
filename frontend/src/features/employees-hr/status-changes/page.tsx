import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo } from "react";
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
import { deleteMovement } from "./services/movementService";
import { toast } from "@/components/Toast";
import type { EmployeeMovement } from "./types";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { filterSubordinateEmployees, getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";

export default function MovementsPage() {
  const navigate = useNavigate();
  const {
    movements, employees, branches, workLocations, departments,
    divisions, positions, employeeTypes, employeeLevels,
    contractTypes, jobStatuses, loading, loadData,
  } = useMovementsData();

  const { isEmployee, isLineManager, isAdmin, isSuperAdmin, canViewSalary } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();

  const isEmployeeOnly = Boolean(isEmployee && !isLineManager && !isAdmin && !isSuperAdmin);
  const isSupervisorOnly = Boolean(isLineManager && !isAdmin && !isSuperAdmin);

  const scopedEmployees = useMemo(() => {
    if (isEmployeeOnly) {
      return myEmployee ? employees.filter((e) => e.id === myEmployee.id) : [];
    }
    if (isSupervisorOnly && myEmployee) {
      return filterSubordinateEmployees(employees, myEmployee, true);
    }
    return employees;
  }, [employees, isEmployeeOnly, isSupervisorOnly, myEmployee]);

  const scopedMovements = useMemo(() => {
    if (isEmployeeOnly) {
      return myEmployee ? movements.filter((m) => m.employee_id === myEmployee.id) : [];
    }
    if (isSupervisorOnly && myEmployee) {
      const subIds = getSubordinateEmployeeIds(employees, myEmployee, true);
      return movements.filter((m) => m.employee_id && subIds.has(m.employee_id));
    }
    return movements;
  }, [movements, employees, isEmployeeOnly, isSupervisorOnly, myEmployee]);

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

  const [showRecordModal, setShowRecordModal] = useState<boolean>(false);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [selectedMovement, setSelectedMovement] = useState<EmployeeMovement | null>(null);
  const [editingMovement, setEditingMovement] = useState<EmployeeMovement | null>(null);

  const filteredMovements = useMovementsFilter({
    movements: scopedMovements, search, selectedStatus, filterDateOption,
    filterContractType, filterJobStatus, filterBranch, filterWorkLocation,
    filterDivision, filterDept, filterRole, filterEmployeeType, filterEmployeeLevel,
  });

  const handleDelete = async (m: EmployeeMovement) => {
    try {
      await deleteMovement(m.id);
      toast(appUiText("Record Deleted"), appUiText("Change status record deleted successfully."), "success");
      await loadData();
    } catch (err) {
      toast(appUiText("Delete Failed"), err instanceof Error ? err.message : appUiText("Failed to delete change status record."), "error");
    }
  };

  const editEmp = useMemo(() => {
    if (!editingMovement) return scopedEmployees[0] || {};
    return scopedEmployees.find((e) => e.id === editingMovement.employee_id) || (editingMovement.employees as any) || scopedEmployees[0] || {};
  }, [editingMovement, scopedEmployees]);

  if (selectedMovement) {
    return (
      <ViewEmployeeChangeStatusDetail
        movement={selectedMovement}
        onBack={() => setSelectedMovement(null)}
      />
    );
  }

  return (
    <RequestSettingsProvider module="change-statuses">
    <div className="min-h-screen space-y-6 bg-background p-3 sm:p-4 lg:p-5 font-sans">
      <MovementsHeader
        movements={filteredMovements}
        onOpenRecordModal={() => setShowRecordModal(true)}
        onOpenSettings={() => navigate("/change-statuses/settings")}
        canCreate={!isEmployeeOnly}
        canManageSettings={!isSupervisorOnly && !isEmployeeOnly}
      />

      <section aria-label="Change Status Records" className="rounded-xl border border-border bg-card shadow-sm">
      <MovementsFilterBar
        search={search} onSearchChange={setSearch}
        selectedStatus={selectedStatus} onStatusChange={setSelectedStatus}
        showSalary={canViewSalary && showSalary}
        onToggleSalary={canViewSalary ? () => setShowSalary(!showSalary) : undefined}
        onOpenImport={!isEmployeeOnly ? () => setShowImportModal(true) : undefined}
        showExport={!isEmployeeOnly}
        showFilterControls={isSuperAdmin}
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
      />

      <div className="bg-card overflow-hidden rounded-b-xl">
        {loading ? (
          <MovementsTableSkeleton />
        ) : (
          <MovementsTableView
            movements={filteredMovements}
            showSalary={canViewSalary && showSalary}
            onSelectMovement={(m) => setSelectedMovement(m)}
            onEditMovement={!isEmployeeOnly ? (m) => setEditingMovement(m) : undefined}
            onDeleteMovement={!isEmployeeOnly ? handleDelete : undefined}
          />
        )}
      </div>
      </section>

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
    </RequestSettingsProvider>
  );
}
