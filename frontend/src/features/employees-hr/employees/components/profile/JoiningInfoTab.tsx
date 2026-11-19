import { memo, useEffect, useState } from "react";
import type { Employee, ReportEntry } from "../../types";
import { JoiningMainInfoSection } from "./joining/JoiningMainInfoSection";
import { JoiningAssetAndAccountSection } from "./joining/JoiningAssetAndAccountSection";
import { EmployeeMovementAttachmentSection } from "../overview/movements/EmployeeMovementAttachmentSection";
import { fetchMovementsByEmployeeId } from "@/features/employees-hr/status-changes/services/movementService";

interface JoiningInfoTabProps {
  employee: Employee;
  manager?: ReportEntry | null;
}

export const JoiningInfoTab = memo(function JoiningInfoTab({
  employee,
  manager,
}: JoiningInfoTabProps) {
  // Joining Info follows the employee's latest applied change status, so it always matches the
  // most recent movement. Reading the movement records is display-only: the Join record itself
  // stays frozen on the Change Status page.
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
          const applied = records
            .filter((record) => !isJoin(record) && record.application_status === "applied")
            .sort((a, b) => {
              const byDate = new Date(b.effective_date || 0).getTime() - new Date(a.effective_date || 0).getTime();
              if (byDate !== 0) return byDate;
              return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
            });
          // Latest applied change status wins; with none, the original Join record still describes
          // the employee. The employee row itself is the last resort.
          const source = applied[0] ?? records.find(isJoin);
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
