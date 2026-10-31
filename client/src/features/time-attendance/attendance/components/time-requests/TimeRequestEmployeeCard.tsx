import { memo, useState, useEffect } from "react";
import type { TimeRequest, Employee } from "../../types";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import { api } from "@/shared/lib/apiClient";

interface TimeRequestEmployeeCardProps {
  request: TimeRequest;
  employee?: Employee | null;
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

export const TimeRequestEmployeeCard = memo(function TimeRequestEmployeeCard({
  request: r,
  employee,
}: TimeRequestEmployeeCardProps) {
  const [empData, setEmpData] = useState<any>(employee || r.employees || null);

  useEffect(() => {
    if (employee && (employee as any).join_date) {
      setEmpData(employee);
      return;
    }
    if (!r.employee_id) return;
    let active = true;
    api
      .get<any>(`/employees/${encodeURIComponent(r.employee_id)}`)
      .then((res) => {
        if (active && res) {
          setEmpData((prev: any) => ({ ...prev, ...res }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [r.employee_id, employee]);

  const emp = empData || r.employees;
  const empName = getAttendanceEmployeeName(emp);
  const empInitials = getInitials(emp);
  const empCode = emp?.employee_code || emp?.biometric_user_id || "—";
  const department = emp?.department || "—";
  const site = emp?.site || r.work_locations?.name || emp?.branches?.name || "—";
  const position = emp?.position || emp?.role || "Staff";
  const businessUnit = emp?.bu_full_name || emp?.branches?.name || r.branches?.name || "OPS SOLUTIONS CO., LTD";
  const joiningDate = formatDMY(emp?.join_date || emp?.start_date);
  const division = emp?.division || "—";
  const supervisor = r.approvers ? `${r.approvers.first_name || ""} ${r.approvers.last_name || ""}`.trim() : (emp?.line_manager || emp?.reports_to || "—");
  const headOfDepartment = emp?.head_of_department || "—";
  const employeeType = (emp?.employment_type || "FULL TIME").toUpperCase();

  return (
    <div className="border border-slate-200/90 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-2xs">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
        <div className="flex flex-col items-center shrink-0">
          <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shadow-xs">
            {emp?.avatar_url ? (
              <img src={emp.avatar_url} alt={empName} className="w-full h-full object-cover object-top" />
            ) : (
              <span className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-slate-200">{empInitials}</span>
            )}
          </div>
          <span className="mt-2.5 px-3 py-0.5 rounded bg-[#10b981] text-white text-[10px] font-bold tracking-wide shadow-2xs">
            Employed
          </span>
        </div>

        <div className="flex-1 min-w-0 w-full text-left">
          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mb-3">
            {empName}
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-6 text-xs">
            {/* Column 1: Code, Position, Division */}
            <div className="space-y-3">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{empCode}</div>
                <div className="text-[11px] text-slate-400 font-normal">Employee Code</div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{position}</div>
                <div className="text-[11px] text-slate-400 font-normal">Position</div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{division}</div>
                <div className="text-[11px] text-slate-400 font-normal">Division</div>
              </div>
            </div>

            {/* Column 2: Department, BU, Supervisor, Head of Department */}
            <div className="space-y-3">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{department}</div>
                <div className="text-[11px] text-slate-400 font-normal">Department</div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{businessUnit}</div>
                <div className="text-[11px] text-slate-400 font-normal">Business Unit</div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{supervisor}</div>
                <div className="text-[11px] text-slate-400 font-normal">Supervisor</div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{headOfDepartment}</div>
                <div className="text-[11px] text-slate-400 font-normal">Head of Department</div>
              </div>
            </div>

            {/* Column 3: Site, Joining Date, Employee Type */}
            <div className="space-y-3">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{site}</div>
                <div className="text-[11px] text-slate-400 font-normal">Site</div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{joiningDate}</div>
                <div className="text-[11px] text-slate-400 font-normal">Joining Date</div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200 uppercase">{employeeType}</div>
                <div className="text-[11px] text-slate-400 font-normal">Employee Type</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

