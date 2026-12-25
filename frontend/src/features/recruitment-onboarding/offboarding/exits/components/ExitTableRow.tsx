import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useContext } from "react";
import { badgeStyle, requestStatuses, StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import type { ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import type { EmployeeExit } from "../types";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";
import { getBranchCode } from "@/features/employees-hr";
import { ExitTableRowMenu } from "./ExitTableRowMenu";
import { formatKhmerFullName, formatEmployeePosition } from "@/shared/lib/employeeName";
import type { ExitStatusTypeSetting } from "../settings/types";

const statusAliases: Record<string, string> = { blacklisted: "Black List", blacklist: "Black List" };

const exitRecordStatus = (label: string) => {
  const name = statusAliases[label.toLowerCase()] ?? label;
  return requestStatuses.exit.find((status) => status.toLowerCase() === name.toLowerCase());
};

interface ExitTableRowProps {
  exitItem: EmployeeExit;
  index: number;
  showSalary?: boolean;
  canManage?: boolean;
  onView: (exit: EmployeeExit) => void;
  onEdit: (exit: EmployeeExit) => void;
  onDelete: (id: string) => void;
  onInterview?: (exit: EmployeeExit) => void;
  onRecover?: (exit: EmployeeExit) => void;
  onMoveBack?: (exit: EmployeeExit) => void;
  statusTypes?: ExitStatusTypeSetting[];
}

const formatDate = (d?: string | null) => {
  if (!d) return "-";
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return d;
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  } catch {
    return d;
  }
};

export const ExitTableRow: React.FC<ExitTableRowProps> = ({
  exitItem: ex,
  index,
  showSalary = false,
  canManage = false,
  onView,
  onEdit,
  onDelete,
  onInterview,
  onRecover,
  onMoveBack,
  statusTypes,
}) => {
  const $ui = useAppUiText();
  const preferences = useContext(StatusPreferences);
  const { hiddenColumns } = preferences;
  const showColumn = (name: ColumnName) => name === "Employee" || !hiddenColumns?.includes(name);
  const emp = ex.employees as any;
  const fullName = formatKhmerFullName(emp);

  const buName = emp?.branches?.name || emp?.bu_full_name || emp?.company || "";
  const buCode = emp?.code_bu || (buName ? getBranchCode(buName) : "HQ");
  const employeeCode = emp?.employee_code || emp?.candidate_code || emp?.id?.slice(0, 8) || "";
  const division = emp?.division || "N/A";
  const department = (emp?.department || "—").toUpperCase();
  const siteName = emp?.work_locations?.name || emp?.site || buCode || "";
  const position = formatEmployeePosition(emp?.position || emp?.role, emp?.employee_level) || "Staff";
  const empType = emp?.employment_type || "FULL-TIME";
  const contractType = (emp?.contract_type || "PERMANENT (UDC)").toUpperCase();
  const contractStart = formatDate(emp?.contract_start_date || emp?.join_date || emp?.start_date);
  const contractEnd = emp?.contract_end_date ? formatDate(emp?.contract_end_date) : "Never";
  const contractPeriod = `${contractStart} - ${contractEnd}`;
  const rawSalary = emp?.contract_rate ?? emp?.basic_salary ?? "0";
  const salaryFreq = emp?.contract_rate_frequency || "Monthly";
  const salaryStruct = emp?.contract_rate_type || "Gross";
  const reasonText = ex.reason_description || ex.reason_type || "Personal Reason";
  const employeeStatus = String(emp?.status || "").trim();
  const statusLabel = employeeStatus
    ? employeeStatus.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter: string) => letter.toUpperCase())
    : ex.status === "cancelled" ? "Cancelled" : "Recorded";
  const recordStatus = exitRecordStatus(statusLabel);
  const customStatusStyle = recordStatus && badgeStyle(preferences[recordStatus]);
  const statusText = (recordStatus && preferences.labels?.[recordStatus]) || $ui(statusLabel);
  const statusSetting = statusTypes?.find((item) => item.name.toLowerCase().replace(/[\s-]+/g, "_") === String(emp?.status || "").toLowerCase().replace(/[\s-]+/g, "_"));
  const statusStyle = ex.is_status_recovery && String(emp?.status).toLowerCase() === "suspended"
    ? "bg-amber-100 text-amber-800"
    : ex.is_status_recovery
      ? "bg-muted text-foreground"
      : ex.status === "cancelled" ? "bg-rose-100 text-rose-700" : "bg-[#2ecc71] text-white";

  return (
    <tr className="hover:bg-primary/3 dark:hover:bg-slate-800/50 transition-colors border-b border-border text-sm text-foreground whitespace-nowrap">
      {showColumn("No.") && <td className="py-3.5 px-3 text-center text-muted-foreground font-medium">{index + 1}</td>}
      {showColumn("Effective date") && <td className="py-3.5 px-4 text-foreground font-normal">{$ui(formatDate(ex.last_working_day))}</td>}
      {showColumn("Exit Type") && <td className="py-3.5 px-4 font-normal text-foreground capitalize">{ex.exit_type?.replace(/_/g, " ") || $ui("Resignation")}</td>}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-muted text-foreground border border-border shrink-0 flex items-center justify-center font-bold text-xs">
            {emp?.avatar_url ? <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" /> : <DefaultAvatarSvg />}
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap">
            <p className="font-semibold text-foreground">{fullName}</p>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-muted text-xs text-foreground font-mono">
              <i className="ri-global-line text-xs text-muted-foreground" />
              <span>{buName || buCode} {employeeCode}</span>
            </span>
          </div>
        </div>
      </td>
      {showColumn("Position") && <td className="py-3.5 px-4">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <p className="font-medium text-foreground">{position}</p>
          <span className="inline-block text-xs font-semibold px-2 py-1 rounded border border-input text-muted-foreground bg-white leading-tight">{empType}</span>
        </div>
      </td>}
      {showColumn("Division") && <td className="py-3.5 px-4"><p className="font-medium text-foreground truncate">{division}</p></td>}
      {showColumn("Department") && <td className="py-3.5 px-4">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <p className="font-medium text-foreground uppercase">{department}</p>
          {siteName && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-muted text-xs text-foreground font-mono">
              <i className="ri-building-line text-xs text-muted-foreground" />
              <span>{siteName}</span>
            </span>
          )}
        </div>
      </td>}
      {showColumn("Contract Type") && <td className="py-3.5 px-4">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <p className="font-medium text-foreground">{contractType}</p>
          <span className="text-xs text-muted-foreground">{contractPeriod}</span>
        </div>
      </td>}
      {showColumn("Rate") && <td className="py-3.5 px-4">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <p className="font-mono text-foreground font-semibold">{showSalary ? $ui("{{value0}} USD", { value0: (rawSalary) }) : "*****"}</p>
          <span className="text-xs font-normal px-2 py-1 rounded-[2px] bg-[#5b9bd5] text-white leading-tight">{salaryFreq}</span>
          <span className="text-xs font-normal px-2 py-1 rounded-[2px] bg-[#5b9bd5] text-white leading-tight">{salaryStruct}</span>
        </div>
      </td>}
      {showColumn("Reason") && <td className="py-3.5 px-4 max-w-[180px]"><p className="font-normal text-muted-foreground truncate" title={$ui(reasonText)}>{$ui(reasonText)}</p></td>}
      {showColumn("Pay Info") && <td className="py-3.5 px-4 text-muted-foreground">—</td>}
      {showColumn("Status") && <td className="py-3.5 px-4">{customStatusStyle ? <span className="inline-block text-xs font-medium py-1 leading-tight" style={customStatusStyle}>{statusText}</span> : <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-[2px] ${statusSetting ? "" : statusStyle} leading-tight`} style={statusSetting ? { color: statusSetting.color, backgroundColor: `${statusSetting.color}20` } : undefined}>{statusText}</span>}</td>}
      <ExitTableRowMenu
        exitItem={ex}
        canManage={canManage}
        onView={onView}
        onEdit={onEdit}
        onDelete={onDelete}
        onInterview={onInterview}
        onRecover={onRecover}
        onMoveBack={onMoveBack}
        statusTypes={statusTypes}
      />
    </tr>
  );
};
