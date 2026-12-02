import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MissionRecord } from "../types";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface OutsideWorkEmployeeCardProps {
  record: MissionRecord;
}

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
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return dateStr || "—";
  }
}

function getInitials(emp?: any) {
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

function getEmployeeFullName(emp?: any): string {
  if (!emp) return "—";
  if (emp.display_name) return emp.display_name;
  if (emp.full_name) return emp.full_name;
  const name = `${emp.first_name || ""} ${emp.last_name || ""}`.trim();
  return name || "—";
}

export const OutsideWorkEmployeeCard = memo(function OutsideWorkEmployeeCard({
  record,
}: OutsideWorkEmployeeCardProps) {
  const $ui = useAppUiText();
  const emp = record.employees;
  const empName = getEmployeeFullName(emp);
  const empInitials = getInitials(emp);
  const empCode = emp?.employee_code || "—";
  const department = emp?.department || "—";
  const site = emp?.site || emp?.branches?.name || "—";
  const position = formatEmployeePosition((emp as any)?.position || emp?.role, (emp as any)?.employee_level) || "—";
  const businessUnit = emp?.bu_full_name || emp?.branches?.name || "—";
  const joiningDate = formatDMY(emp?.join_date || emp?.start_date);
  const division = emp?.division || "—";
  const supervisor = emp?.line_manager || emp?.reports_to || "—";
  const headOfDepartment = emp?.head_of_department || "—";
  const employeeType = emp?.employment_type?.replace(/_/g, "-").toUpperCase() || "—";

  const rawStatus = (emp as { status?: string | null } | undefined)?.status;
  const statusLabel = !rawStatus || rawStatus.toLowerCase() === "active" ? "Employed" : rawStatus;

  // Same three-column arrangement as View Mission Detail → Employee Info.
  const columns: { label: string; value: string; upper?: boolean }[][] = [
    [
      { label: $ui("Employee Code"), value: empCode },
      { label: $ui("Position"), value: position },
      { label: $ui("Department"), value: department, upper: true },
    ],
    [
      { label: $ui("Supervisor"), value: supervisor },
      { label: $ui("Head of Department"), value: headOfDepartment },
      { label: $ui("Division"), value: division },
      { label: $ui("Employee Type"), value: employeeType, upper: true },
    ],
    [
      { label: $ui("Site"), value: site },
      { label: $ui("Business Unit"), value: businessUnit },
      { label: $ui("Joining Date"), value: joiningDate },
    ],
  ];

  return (
    <div className="space-y-3">
      <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("EMPLOYEE INFO")}</h2>
      <div className="border border-border rounded-sm p-6 sm:p-7 bg-white shadow-2xs">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 sm:gap-12">
          <div className="flex flex-col items-center shrink-0 w-36 sm:w-44">
            <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center">
              {emp?.avatar_url ? (
                <img src={emp.avatar_url} alt={empName} className="w-full h-full object-cover object-top" />
              ) : (
                <span className="text-2xl font-bold text-muted-foreground">{empInitials}</span>
              )}
            </div>
            <div className="mt-3 px-3 py-0.5 bg-[#e6f9f0] dark:bg-emerald-950/40 text-[#10b981] dark:text-emerald-400 text-[11px] font-semibold rounded-xs shadow-2xs">
              {$ui(statusLabel)}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 min-w-0 w-full text-xs">
            {columns.map((column, colIdx) => (
              <div key={colIdx} className={colIdx === 0 ? "space-y-4 min-w-0" : "space-y-4 min-w-0 md:pt-7"}>
                {colIdx === 0 && (
                  <h3 className="text-base sm:text-lg font-bold text-foreground leading-tight break-words">{empName}</h3>
                )}
                {column.map((field) => (
                  <div key={field.label} className="min-w-0">
                    <p className={`font-semibold text-foreground text-xs break-words${field.upper ? " uppercase leading-relaxed" : ""}`}>
                      {field.value}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{field.label}</p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

