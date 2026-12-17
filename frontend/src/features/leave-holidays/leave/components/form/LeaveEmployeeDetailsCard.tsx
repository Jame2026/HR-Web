import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Employee } from "../../types";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";
import type { EmployeeWorkStatus } from "../../utils/employeeWorkStatus";
import { getEmployeeWorkStatus } from "../../utils/employeeWorkStatus";

interface Props {
  selectedEmployee: Employee;
  supervisorName?: string;
  headOfDepartmentName?: string;
  workStatus?: EmployeeWorkStatus;
}

function formatDMY(dateStr?: string | null): string {
  if (!dateStr) return "---";
  try {
    const clean = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
    const parts = clean.split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return dateStr || "---";
  }
}

export function LeaveEmployeeDetailsCard({
  selectedEmployee,
  supervisorName,
  headOfDepartmentName,
  workStatus: providedWorkStatus,
}: Props) {
  const $ui = useAppUiText();
  const empName = getLeaveEmployeeName(selectedEmployee);
  const empInitials = getLeaveEmployeeInitials(selectedEmployee);
  const empCode = selectedEmployee.employee_code || selectedEmployee.biometric_user_id || selectedEmployee.employee_id || "0";
  const department = selectedEmployee.department || "—";
  const site = selectedEmployee.site || selectedEmployee.branches?.name || selectedEmployee.branches?.location || "—";
  const rawPosition = (selectedEmployee.position || selectedEmployee.role || "").trim();
  const employeeLevel = (selectedEmployee.employee_level || "").trim();
  const position = rawPosition
    ? employeeLevel && !rawPosition.toLowerCase().includes(employeeLevel.toLowerCase())
      ? `${rawPosition} (${employeeLevel})`
      : rawPosition
    : "—";
  const workStatus = providedWorkStatus ?? getEmployeeWorkStatus(selectedEmployee, null);
  const businessUnit = selectedEmployee.bu_full_name || selectedEmployee.branches?.name || selectedEmployee.code_bu || "—";
  const joiningDate = formatDMY(selectedEmployee.join_date || selectedEmployee.start_date);
  const division = selectedEmployee.division || "—";
  const supervisor = supervisorName !== undefined ? supervisorName : (selectedEmployee.line_manager || selectedEmployee.reports_to || "—");
  const headOfDepartment = headOfDepartmentName !== undefined ? headOfDepartmentName : (selectedEmployee.head_of_department || "—");
  const employeeType = (selectedEmployee.employment_type || "FULL-TIME").toUpperCase();

  const detailRows = [
    { label: $ui("Company"), value: businessUnit },
    { label: $ui("Site"), value: site },
    { label: $ui("Division"), value: division },
    { label: $ui("Department"), value: department },
    { label: $ui("Supervisor"), value: supervisor },
    { label: $ui("Head of Department"), value: headOfDepartment },
    { label: $ui("Joining Date"), value: joiningDate },
    { label: $ui("Employee Type"), value: employeeType },
  ];

  return (
    <>
      {/* Mobile compact view */}
      <section aria-label={$ui("EMPLOYEE INFO")} className="rounded-lg border border-border bg-slate-50/60 p-3 dark:bg-muted/20 md:hidden">
        <div className="flex items-center gap-3">
          <div className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-full border border-border bg-muted flex items-center justify-center">
            {selectedEmployee.avatar_url ? (
              <img src={selectedEmployee.avatar_url} alt={empName} className="h-full w-full object-cover object-top" />
            ) : (
              <span className="text-lg font-bold text-foreground">{empInitials}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="truncate text-sm font-bold text-foreground">{empName}</h4>
              <span className={`shrink-0 rounded ${workStatus.badgeClass} px-2 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-2xs`}>{$ui(workStatus.label)}</span>
            </div>
            <p className="truncate text-[11px] text-muted-foreground">{empCode} · {position}</p>
          </div>
        </div>

        <details className="mt-3 rounded border border-border bg-white/60 dark:bg-slate-900/40">
          <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-foreground">{$ui("Employee details")}</summary>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border px-3 py-2 text-xs">
            {detailRows.map((r) => (
              <div key={r.label} className="min-w-0">
                <div className="text-[10px] font-medium text-muted-foreground">{r.label}</div>
                <div className="truncate font-semibold text-foreground">{r.value}</div>
              </div>
            ))}
          </div>
        </details>
      </section>

      {/* Desktop view (unchanged) */}
      <section aria-label={$ui("EMPLOYEE INFO")} className="hidden rounded-lg border border-border bg-slate-50/60 p-4 dark:bg-muted/20 sm:p-5 md:block">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-8">
        <div className="flex shrink-0 flex-col items-center gap-2 sm:w-64 sm:border-r sm:border-border sm:pr-4">
          <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center shadow-xs">
            {selectedEmployee.avatar_url ? (
              <img src={selectedEmployee.avatar_url} alt={empName} className="w-full h-full object-cover object-top" />
            ) : (
              <span className="text-3xl sm:text-4xl font-bold text-foreground">{empInitials}</span>
            )}
          </div>
          <span className={`mt-2.5 px-3 py-0.5 rounded ${workStatus.badgeClass} text-white text-[10px] font-bold tracking-wide shadow-2xs`}>{$ui(workStatus.label)}</span>
        </div>

        <div className="flex-1 min-w-0 w-full text-left">
          <h4 className="mb-3 text-base font-bold text-foreground">
            {empName}
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-8 text-xs">
            {/* Column 1: Code, Position, Division */}
            <div className="space-y-3">
              <div>
                <div className="text-sm font-semibold text-foreground">{empCode}</div>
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
    </section>
    </>
  );
}