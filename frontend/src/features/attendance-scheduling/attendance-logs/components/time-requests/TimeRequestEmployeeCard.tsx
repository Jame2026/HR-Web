import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, type ReactNode } from "react";
import type { TimeRequest, Employee } from "../../types";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import { api } from "@/shared/lib/apiClient";

export type EmployeeCardRequest = Pick<TimeRequest,
  "employee_id" | "employees" | "work_locations" | "branches" | "supervisor_name" | "department_head_name">;

interface TimeRequestEmployeeCardProps {
  request: EmployeeCardRequest;
  employee?: Employee | null;
  headerActions?: ReactNode;
}

/**
 * Format employee dates as DD/MM/YYYY, preserving unparseable values.
 */
function formatDMY(dateStr?: string | null): string {
  if (!dateStr) return "—";
  try {
    const clean = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
    const parts = clean.split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
    }
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return dateStr || "—";
  }
}

/**
 * Build avatar initials from display or first/last names.
 */
function getInitials(emp?: Employee | null) {
  if (!emp) return "—";
  if (emp.display_name) {
    const parts = emp.display_name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return emp.display_name.slice(0, 2).toUpperCase();
  }
  const f = emp.first_name?.[0] || "";
  const l = emp.last_name?.[0] || "";
  return (f + l).toUpperCase() || "—";
}

/**
 * Show employee details and fetch missing profile fields without applying stale responses.
 */
export const TimeRequestEmployeeCard = memo(function TimeRequestEmployeeCard({
  request: r,
  employee,
  headerActions,
}: Readonly<TimeRequestEmployeeCardProps>) {
  const $ui = useAppUiText();
  const [empData, setEmpData] = useState<Employee | null>(employee || r.employees || null);

  /**
   * Use the supplied profile or fetch missing employee details.
   */
  useEffect(() => {
    if (employee?.join_date) {
      setEmpData(employee);
      return;
    }
    if (!r.employee_id) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    api
      .get<Employee>(`/employees/${encodeURIComponent(r.employee_id)}`, { signal })
      .then((res) => {
        if (!signal.aborted && res) {
          setEmpData(prev => ({ ...prev, ...res }));
        }
      })
      .catch(() => { /* Keep the employee summary supplied with the request. */ });
    return () => controller.abort();
  }, [r.employee_id, employee]);

  const emp = empData || r.employees;
  const empName = getAttendanceEmployeeName(emp);
  const empInitials = getInitials(emp);
  const empCode = emp?.employee_code || emp?.biometric_user_id || "—";
  const department = emp?.department || "—";
  const site = emp?.site || r.work_locations?.name || emp?.branches?.name || "—";
  const position = emp?.position || emp?.role || "—";
  const businessUnit = emp?.bu_full_name || emp?.branches?.name || r.branches?.name || "—";
  const joiningDate = formatDMY(emp?.join_date || emp?.start_date);
  const division = emp?.division || "—";
  const supervisor = r.supervisor_name || emp?.line_manager || "—";
  const headOfDepartment = r.department_head_name || emp?.head_of_department || "—";
  const employeeType = emp?.employment_type?.toUpperCase() || "—";

  return (
    <div className="border border-border rounded-lg bg-white p-4 sm:p-5 shadow-2xs">
      {headerActions && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <h2 className="text-xs font-bold uppercase tracking-wide text-[#0077b6] dark:text-sky-400">{$ui("Employee Info")}</h2>
        {headerActions}
      </div>}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
        <div className="flex flex-col items-center shrink-0">
          <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center shadow-xs">
            {emp?.avatar_url ? (
              <img src={emp.avatar_url} alt={empName} className="w-full h-full object-cover object-top" />
            ) : (
              <span className="text-2xl sm:text-3xl font-bold text-foreground">{empInitials}</span>
            )}
          </div>
          {emp?.status && (
            <span className={`mt-2.5 rounded px-3 py-0.5 text-[10px] font-bold tracking-wide shadow-2xs ${emp.status === "active" ? "bg-[#10b981] text-white" : "bg-muted text-muted-foreground"}`}>
              {$ui(emp.status === "active" ? "Employed" : emp.status)}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 w-full text-left">
          <h4 className="text-sm sm:text-base font-bold text-foreground mb-3">
            {empName}
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-6 text-xs">
            {/* Column 1: Code, Position, Division */}
            <div className="space-y-3">
              <div>
                <div className="font-semibold text-foreground">{empCode}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Employee Code")}</div>
              </div>
              <div>
                <div className="font-semibold text-foreground">{position}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Position")}</div>
              </div>
              <div>
                <div className="font-semibold text-foreground">{division}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Division")}</div>
              </div>
            </div>

            {/* Column 2: Department, BU, Supervisor, Head of Department */}
            <div className="space-y-3">
              <div>
                <div className="font-semibold text-foreground">{department}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Department")}</div>
              </div>
              <div>
                <div className="font-semibold text-foreground">{businessUnit}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Business Unit")}</div>
              </div>
              <div>
                <div className="font-semibold text-foreground">{supervisor}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Supervisor")}</div>
              </div>
              <div>
                <div className="font-semibold text-foreground">{headOfDepartment}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Head of Department")}</div>
              </div>
            </div>

            {/* Column 3: Site, Joining Date, Employee Type */}
            <div className="space-y-3">
              <div>
                <div className="font-semibold text-foreground">{site}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Site")}</div>
              </div>
              <div>
                <div className="font-semibold text-foreground">{joiningDate}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Joining Date")}</div>
              </div>
              <div>
                <div className="font-semibold text-foreground uppercase">{employeeType}</div>
                <div className="text-[11px] text-muted-foreground font-normal">{$ui("Employee Type")}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

