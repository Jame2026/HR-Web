import { memo, useEffect, useState } from "react";
import type { Employee, ReportEntry } from "../../types";
import { JoiningMainInfoSection } from "./joining/JoiningMainInfoSection";
import { JoiningAssetAndAccountSection } from "./joining/JoiningAssetAndAccountSection";
import { EmployeeMovementAttachmentSection } from "../overview/movements/EmployeeMovementAttachmentSection";
import { fetchMovementsByEmployeeId } from "@/features/employees-hr/status-changes/services/movementService";
import { currentMovementId } from "../overview/movements/movementDisplayUtils";

interface JoiningInfoTabProps {
  employee: Employee;
  manager?: ReportEntry | null;
}

export const JoiningInfoTab = memo(function JoiningInfoTab({
  employee,
  manager,
}: JoiningInfoTabProps) {
  // Joining Info follows only the latest applied change status effective by the Cambodia business
  // date. Future and older history stay on Change Status; the original Join record stays frozen.
  const [joiningSnapshot, setJoiningSnapshot] = useState<Record<string, any> | null>(null);

  // Joining fields in the signature refresh the snapshot after the employee row or the Join
  // record is corrected; the movement event covers edits made from another screen.
  const joiningSignature = [
    employee.join_date, employee.division, employee.department, employee.position,
    employee.employment_type, employee.contract_type, employee.contract_effective_date,
  ].join("|");

  useEffect(() => {
    if (!employee.id) return;
    let active = true;
    const load = () => {
      fetchMovementsByEmployeeId(employee.id)
        .then((records) => {
          if (!active) return;
          const isJoin = (record: { title?: string | null }) => (record.title ?? "").trim().toLowerCase() === "join";
          const currentId = currentMovementId(records.filter((record) => !isJoin(record)));
          // With no current-date-eligible change status, the original Join record still describes
          // the employee. The employee row itself is the last resort.
          const source = records.find((record) => record.id === currentId) ?? records.find(isJoin);
          const values = source?.new_values;
          setJoiningSnapshot(values && typeof values === "object" ? values : null);
        })
        .catch(() => {
          if (active) setJoiningSnapshot(null);
        });
    };
    load();
    const onSaved = (event: Event) => {
      const employeeId = (event as CustomEvent).detail?.employee_id;
      if (!employeeId || employeeId === employee.id) load();
    };
    window.addEventListener("employee-movement-created", onSaved);
    return () => {
      active = false;
      window.removeEventListener("employee-movement-created", onSaved);
    };
  }, [employee.id, joiningSignature]);

  return (
    <div className="bg-white border border-border rounded-sm sm:rounded-md p-5 sm:p-6 shadow-xs space-y-6">
      {/* 1. Joining Info & Contract Info */}
      <JoiningMainInfoSection employee={employee} manager={manager} joiningSnapshot={joiningSnapshot} />

      {/* 2. Asset Info Table & Account User Info */}
      <JoiningAssetAndAccountSection employee={employee} />

      {/* 3. Attachment Info */}
      <EmployeeMovementAttachmentSection employee={employee} categoryKey="joining" />
    </div>
  );
});
