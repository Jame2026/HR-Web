import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useState } from "react";
import { fetchEmployeeById } from "@/features/employees-hr";
import type { LeaveRequest } from "../../types";
import { formatDMY, getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";
import { formatDepartmentName } from "@/features/employees-hr";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface LeaveDetailEmployeeInfoProps {
  request: LeaveRequest;
}

export const LeaveDetailEmployeeInfo = memo(function LeaveDetailEmployeeInfo({
  request,
}: LeaveDetailEmployeeInfoProps) {
  const $ui = useAppUiText();
  const [extraEmp, setExtraEmp] = useState<{
    join_date?: string | null;
    employment_type?: string | null;
    contract_type?: string | null;
    branch_name?: string | null;
    supervisor_name?: string | null;
    employee_code?: string | null;
  }>({});

  const emp = request.employees;
  const empName = getLeaveEmployeeName(emp);
  const effectiveCode = extraEmp.employee_code || emp?.employee_code || emp?.biometric_user_id || "";

  useEffect(() => {
    let active = true;
    async function fetchFullEmp() {
      try {
        const data = await fetchEmployeeById(request.employee_id);

        if (data && active) {
          let supervisorName = "Unknown";
          if (data.reports_to) {
            const sup = await fetchEmployeeById(data.reports_to);
            if (sup) supervisorName = getLeaveEmployeeName(sup);
          }

          const rawCode = data.employee_code || data.biometric_user_id || "";
          const branchName =
            (data as any)?.branches?.name ||
            (data as any)?.branches?.company_name ||
            "OPS SOLUTIONS CO., LTD";

          setExtraEmp({
            join_date: data.join_date ? formatDMY(data.join_date) : "15/09/2025",
            employment_type: (data as any)?.employment_type || "FULL-TIME",
            contract_type: (data as any)?.contract_type || "PERMANENT (UDC)",
            branch_name: branchName,
            supervisor_name: supervisorName,
            employee_code: rawCode,
          });
        }
      } catch {
        // fallback
      }
    }
    if (request.employee_id) {
      fetchFullEmp();
    }
    return () => {
      active = false;
    };
  }, [request.employee_id]);

  return (
    <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 shadow-2xs space-y-3">
      <div className="text-[#0284c7] dark:text-sky-400 font-bold text-xs tracking-wider uppercase pb-2 border-b border-border">{$ui("Employee Profile")}</div>

      {/* Avatar & Employee Basic Info */}
      <div className="flex items-center gap-3">
        {emp?.avatar_url ? (
          <img
            src={emp.avatar_url}
            alt={empName}
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-border shadow-2xs"
          />
        ) : (
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-muted text-foreground font-bold text-base flex items-center justify-center border border-border shadow-2xs">
            {$ui(getLeaveEmployeeInitials(emp))}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-foreground truncate">
            {empName}
          </h3>
          {effectiveCode && (
            <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
              {effectiveCode}
            </p>
          )}
        </div>
      </div>

      {/* Metadata with Icons */}
      <div className="space-y-2 text-xs pt-1">
        {/* Designation */}
        <div className="flex items-center gap-2 text-foreground font-medium">
          <i className="ri-id-card-line text-muted-foreground text-sm shrink-0" />
          <span className="truncate">{formatEmployeePosition((emp as any)?.position || emp?.role, (emp as any)?.employee_level) || $ui("Software Developer Intern")}</span>
        </div>

        {/* Department */}
        <div className="flex items-center gap-2 text-foreground font-medium">
          <i className="ri-briefcase-line text-muted-foreground text-sm shrink-0" />
          <span className="truncate uppercase">{$ui(formatDepartmentName(emp?.department || "TECHNOLOGY & DEVELOPMENT"))}</span>
        </div>

        {/* 2-Column Row 1: Supervisor & BU Location with Employee Code */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div className="flex items-center gap-2 text-foreground font-medium min-w-0">
            <i className="ri-user-follow-line text-muted-foreground text-sm shrink-0" />
            <span className="truncate">{extraEmp.supervisor_name || $ui("Not Assigned")}</span>
          </div>
          <div className="flex items-center gap-2 text-foreground font-medium min-w-0">
            <i className="ri-global-line text-muted-foreground text-sm shrink-0" />
            <span className="truncate font-medium">
              {extraEmp.branch_name || $ui("OPS SOLUTIONS CO., LTD")}{effectiveCode ? $ui("{{value0}}", { value0: (effectiveCode) }) : ""}
            </span>
          </div>
        </div>

        {/* 2-Column Row 2: Employment Type & Contract Type */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div className="flex items-center gap-2 text-foreground font-medium min-w-0">
            <i className="ri-file-text-line text-muted-foreground text-sm shrink-0" />
            <span className="truncate uppercase">{extraEmp.employment_type || $ui("FULL-TIME")}</span>
          </div>
          <div className="flex items-center gap-2 text-foreground font-medium min-w-0">
            <i className="ri-shield-star-line text-muted-foreground text-sm shrink-0" />
            <span className="truncate uppercase">{extraEmp.contract_type || $ui("PERMANENT (UDC)")}</span>
          </div>
        </div>
      </div>
    </div>
  );
});
